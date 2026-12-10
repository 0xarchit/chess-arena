import assert from 'node:assert/strict';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { createGunzip, createGzip } from 'node:zlib';
import mongoose from 'mongoose';
import { pgnOf } from '../src/chess.js';
import { Game, Rating, User, connectDb } from '../src/db.js';

const { MongoClient, BSON } = mongoose.mongo;
const format = 'chess-arena-snapshot-v1';

function databaseName(uri) {
  const name = /^mongodb(?:\+srv)?:\/\/[^/]+\/([A-Za-z0-9_-]+)(?:\?|$)/.exec(uri ?? '')?.[1];
  if (!name) throw new Error('Use a MongoDB URI that names a database.');
  return name;
}

export async function writeSnapshot(uri, archive) {
  const name = databaseName(uri);
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 90000 });
  try {
    const db = client.db(name);
    const names = (await db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray())
      .map(({ name }) => name).filter(name => !name.startsWith('system.') && name !== 'logins').sort();
    if (!names.includes(User.collection.name) || !names.includes(Game.collection.name)) {
      throw new Error('The source is missing the arena user or game collection.');
    }
    let count = 0;
    async function* records() {
      yield JSON.stringify([format]) + '\n';
      // A snapshot session uses the first read's timestamp for every subsequent collection.
      const session = client.startSession({ snapshot: true });
      try {
        for (const name of names) {
          yield JSON.stringify(['collection', name]) + '\n';
          const cursor = db.collection(name).find({}, { session, raw: true, batchSize: 100 });
          for await (const document of cursor) {
            if (!Buffer.isBuffer(document)) throw new Error('Expected raw BSON from MongoDB.');
            yield document.toString('base64') + '\n';
            count++;
          }
        }
      } finally {
        await session.endSession();
      }
      yield JSON.stringify(['end', count]) + '\n';
    }
    await pipeline(records(), createGzip(), createWriteStream(archive, { flags: 'wx', mode: 0o600 }));
    return count;
  } finally {
    await client.close();
  }
}

export async function restoreSnapshot(uri, archive) {
  const name = databaseName(uri);
  if (!/^mongodb:\/\/(?:localhost|127\.0\.0\.1):\d+\//.test(uri) || !name.endsWith('_test')) {
    throw new Error('Restore requires a local disposable database ending in _test.');
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  const db = client.db(name);
  let restoring = false;
  try {
    const { setName } = await db.admin().command({ hello: 1 });
    if (!setName) throw new Error('Restore requires a replica set.');
    if ((await db.listCollections().toArray()).length) throw new Error('Restore requires an empty database.');
    restoring = true;
    let started = false;
    let ended = false;
    let count = 0;
    let collection;
    let batch = [];
    const names = new Set();
    async function flush() {
      if (!batch.length) return;
      await db.collection(collection).insertMany(batch);
      batch = [];
    }
    const unzip = createGunzip();
    const lines = createInterface({ input: unzip, crlfDelay: Infinity });
    const reading = pipeline(createReadStream(archive), unzip).then(() => null, error => error);
    // Wait for gzip integrity checks before treating the restore as complete.
    try {
      for await (const line of lines) {
        if (ended) throw new Error('Found data after the archive footer.');
        if (line.startsWith('[')) {
          const [marker, value] = JSON.parse(line);
          if (!started && marker === format) {
            started = true;
          } else if (started && marker === 'collection' && /^[A-Za-z0-9_]+$/.test(value) && !names.has(value)) {
            await flush();
            names.add(value);
            collection = value;
            await db.createCollection(collection);
          } else if (started && marker === 'end' && value === count) {
            await flush();
            ended = true;
          } else throw new Error('Invalid snapshot structure.');
          continue;
        }
        if (!collection) throw new Error('Found data outside a collection.');
        batch.push(BSON.deserialize(Buffer.from(line, 'base64'), { promoteValues: false }));
        count++;
        if (batch.length === 100) await flush();
      }
      const readError = await reading;
      if (readError) throw readError;
    } finally {
      lines.close();
      unzip.destroy();
      await reading;
    }
    if (!ended) throw new Error('Incomplete snapshot.');
    return count;
  } catch (error) {
    if (restoring) await db.dropDatabase();
    throw error;
  } finally {
    await client.close();
  }
}

async function verifyRestore(uri) {
  try {
    await connectDb(uri);
    const game = await Game.findOne({ status: 'FINISHED', rated: true, 'moves.0': { $exists: true } }).lean();
    assert.ok(game, 'Restore drill needs a finished rated game with moves.');
    const gameId = String(game._id);
    const [white, black, ratings] = await Promise.all([
      User.findById(game.white).lean(), User.findById(game.black).lean(), Rating.find({ gameId }).lean(),
    ]);
    assert.ok(white && black, 'The game must have both players.');
    assert.match(pgnOf(game, white.username, black.username), /1\. \S+/);
    assert.equal(ratings.length, 2);
    for (const [side, userId] of [['w', game.white], ['b', game.black]]) {
      const rating = ratings.find(entry => entry.userId === userId);
      assert.equal(rating?.delta, game.ratingDelta[side]);
      assert.equal(rating?.category, game.timeControl.category);
    }
    console.log('Restored a finished game, replayed its PGN and matched both rating entries.');
  } finally {
    await mongoose.disconnect();
  }
}

async function main() {
  try {
    const [mode, archive] = process.argv.slice(2);
    if (!archive || !['export', 'restore'].includes(mode)) throw new Error('Use export or restore with an archive path.');
    if (mode === 'export') {
      const count = await writeSnapshot(process.env.BACKUP_MONGO_URI, archive);
      console.log(`Exported ${count} records from a consistent snapshot.`);
    } else {
      const uri = process.env.RESTORE_MONGO_URI;
      const count = await restoreSnapshot(uri, archive);
      console.log(`Restored ${count} records.`);
      await verifyRestore(uri);
    }
  } catch (error) {
    const detail = error instanceof assert.AssertionError ? error.message : error.code ?? '';
    console.error('Snapshot operation failed:', error.name, detail);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
