import bcrypt from 'bcryptjs';
import { Chess } from 'chess.js';
import mongoose from 'mongoose';
import { connectDb, Game, Login, User } from '../src/db.js';
import { createGameService } from '../src/games.js';
import { demoAccounts, demoPlayers, migrateDemoAdmin, validDemoPassword } from '../src/demo-admin.js';

const openings = [
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'],
  ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'],
  ['c4', 'e5', 'Nc3', 'Nf6', 'g3', 'd5'],
  ['Nf3', 'd5', 'g3', 'c5', 'Bg2', 'Nc6'],
];
const clockOptions = ['3+2', '1+0', '10+0', '5+0'];

async function getDemoUser(username, rating, password, passwordHash) {
  const identity = demoAccounts.get(username);
  return mongoose.connection.transaction(async session => {
    const existing = await User.findOne(identity).select('+passwordHash').session(session);
    if (existing) {
      const passwordChanged = !(await bcrypt.compare(password, existing.passwordHash));
      if (passwordChanged || !existing.isDemo) {
        await User.updateOne({ _id: existing.id }, { isDemo: true, passwordHash }, { session });
        await Login.deleteMany({ userId: existing.id }, { session });
      }
      return existing.id;
    }
    const [user] = await User.create([{
      ...identity, username, isDemo: true, passwordHash,
      ratings: { bullet: rating, blitz: rating, rapid: rating },
    }], { session });
    return user.id;
  });
}

async function seed() {
  const { MONGO_URI, DEMO_PASSWORD, ELO_K = '32' } = process.env;
  if (!MONGO_URI) throw new Error('Set MONGO_URI before running the seed script.');
  if (!validDemoPassword(DEMO_PASSWORD)) throw new Error('Set DEMO_PASSWORD before seeding. Use 8–72 UTF-8 bytes.');
  await connectDb(MONGO_URI);
  await migrateDemoAdmin();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const users = [];
  for (const [name, rating] of demoPlayers) users.push(await getDemoUser(name, rating, DEMO_PASSWORD, passwordHash));
  await getDemoUser('arena_admin', 1200, DEMO_PASSWORD, passwordHash);
  const games = createGameService({ ABORT_WINDOW_MS: 20000, ELO_K: Number(ELO_K) }, async () => {});
  const finished = await Game.countDocuments({
    white: { $in: users }, black: { $in: users },
    mode: 'MATCHMAKING', status: { $in: ['FINISHED', 'VOIDED'] },
  });

  for (let index = finished; index < 20; index++) {
    const white = users[index % users.length];
    const black = users[(index + 1 + Math.floor(index / users.length)) % users.length];
    const game = await games.create({
      first: white, second: black, colour: 'w', label: clockOptions[index % clockOptions.length],
      mode: 'MATCHMAKING', rated: true,
    });
    await games.join(game.id, white);
    await games.join(game.id, black);
    const board = new Chess();
    for (const [ply, san] of openings[index % openings.length].entries()) {
      const userId = board.turn() === 'w' ? white : black;
      const move = board.move(san);
      await games.move(game.id, userId, { uci: move.lan, moveNo: ply + 1 });
    }
    await games.action(game.id, index % 3 === 0 ? white : black, 'resign');
  }
  console.log('Demo data ready. Six players, one admin, and at least 20 finished rated games.');
}

try {
  await seed();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
