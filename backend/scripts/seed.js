import bcrypt from 'bcryptjs';
import { Chess } from 'chess.js';
import mongoose from 'mongoose';
import { connectDb, Game, User } from '../src/db.js';
import { createGameService } from '../src/games.js';
import { migrateDemoAdmin } from '../src/demo-admin.js';

const demos = [
  ['arena_riya', 1200], ['arena_kabir', 1260], ['arena_asha', 1030],
  ['arena_dev', 1520], ['arena_isha', 1720], ['arena_veer', 1340],
];
const openings = [
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'],
  ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'],
  ['c4', 'e5', 'Nc3', 'Nf6', 'g3', 'd5'],
  ['Nf3', 'd5', 'g3', 'c5', 'Bg2', 'Nc6'],
];
const clockOptions = ['3+2', '1+0', '10+0', '5+0'];

async function getDemoUser(username, role, rating, passwordHash) {
  const email = `${username}@example.test`;
  const existing = await User.findOne({ usernameKey: username, email, role });
  if (existing) return existing.id;
  const user = await User.create({
    username, usernameKey: username, email, role, passwordHash,
    ratings: { bullet: rating, blitz: rating, rapid: rating },
  });
  return user.id;
}

async function seed() {
  const { MONGO_URI, DEMO_PASSWORD = 'ArenaDemo2026', ELO_K = '32' } = process.env;
  if (!MONGO_URI) throw new Error('Set MONGO_URI before running the seed script.');
  if (DEMO_PASSWORD.length < 8 || Buffer.byteLength(DEMO_PASSWORD) > 72) throw new Error('Demo password must be 8–72 UTF-8 bytes.');
  await connectDb(MONGO_URI);
  await migrateDemoAdmin();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const users = [];
  for (const [name, rating] of demos) users.push(await getDemoUser(name, 'PLAYER', rating, passwordHash));
  await getDemoUser('arena_admin', 'DEMO_ADMIN', 1200, passwordHash);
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
