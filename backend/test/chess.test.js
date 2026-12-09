import assert from 'node:assert/strict';
import test from 'node:test';
import { Chess } from 'chess.js';
import { analyzeGame, scoreReview } from '../src/analysis.js';
import { displayClocks, DRAW, eloDelta, pgnOf, replay, terminal, timeExpired } from '../src/chess.js';
import { ratingBand } from '../src/matchmaking.js';

test('Elo matches the problem statement and queue ranges widen on schedule', () => {
  assert.equal(eloDelta(1200, 1260, '1-0', 32), 19);
  assert.equal(eloDelta(1200, 1200, DRAW, 32), 0);
  assert.equal(ratingBand(9999), 100);
  assert.equal(ratingBand(10000), 150);
  assert.equal(ratingBand(60000), 400);
});

test('server clocks charge only the active player and preserve zero on timeout', () => {
  const game = {
    status: 'ACTIVE', mode: 'MATCHMAKING', turn: 'w', fen: new Chess().fen(),
    deadlineAt: new Date(3000), clocks: { wMs: 2000, bMs: 2000, lastMoveAt: new Date(1000) },
  };
  assert.deepEqual(displayClocks(game, 2150), { w: 850, b: 2000 });
  assert.equal(timeExpired(game, 2999), null);
  assert.deepEqual(timeExpired(game, 3000), { result: '0-1', reason: 'TIMEOUT' });
  game.fen = '7k/8/8/8/8/8/R7/K7 w - - 0 1';
  assert.deepEqual(timeExpired(game, 3000), { result: DRAW, reason: 'TIMEOUT' });
  game.fen = '8/8/8/8/8/8/r1k5/K7 w - - 0 1';
  assert.deepEqual(new Chess(game.fen).moves(), ['Kxa2']);
  assert.deepEqual(timeExpired(game, 3000), { result: DRAW, reason: 'TIMEOUT' });
  game.clocks.lastMoveAt = null;
  assert.deepEqual(timeExpired(game, 3000), { result: '*', reason: 'ABORT' });
});

test('replay retains repetition history and serializes valid PGN results', () => {
  const initialFen = new Chess().fen();
  const moves = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'].map(san => ({ san }));
  const game = {
    initialFen, moves, timeControl: { baseMs: 180000, incMs: 2000 }, result: DRAW,
    createdAt: '2026-01-01T12:00:00.000Z',
  };
  assert.deepEqual(terminal(replay(game)), { result: DRAW, reason: 'REPETITION' });
  const pgn = pgnOf(game, 'Alice', 'Bob');
  assert.match(pgn, /\[Result "1\/2-1\/2"\]/);
  assert.match(pgn, /1\/2-1\/2$/);
});

test('classification uses mover perspective and clamps accuracy', () => {
  const result = scoreReview([{ cp: 0 }, { cp: -210 }, { cp: 0 }]);
  assert.deepEqual(result.classifications.map(item => item.label), ['Blunder', 'Blunder']);
  assert.equal(result.accuracy.w, result.accuracy.b);
  assert.ok(result.accuracy.w >= 0 && result.accuracy.w <= 100);
});

test('adjudication distinguishes stalemate, insufficient material, and the fifty-move rule', () => {
  const cases = [
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'STALEMATE'],
    ['7k/8/8/8/8/8/8/K7 w - - 0 1', 'INSUFFICIENT'],
    ['7k/8/8/8/8/8/R7/K7 w - - 100 51', 'FIFTY_MOVE'],
  ];
  for (const [fen, reason] of cases) assert.deepEqual(terminal(new Chess(fen)), { result: DRAW, reason });
});

test('Stockfish subprocess evaluates every position and reports progress', async () => {
  const progress = [];
  const game = {
    initialFen: new Chess().fen(),
    moves: [{ san: 'e4', uci: 'e2e4' }, { san: 'e5', uci: 'e7e5' }],
  };
  const result = await analyzeGame(game, 5, value => progress.push(value));
  assert.deepEqual(result.evals.map(item => item.ply), [0, 1, 2]);
  assert.equal(result.classifications.length, 2);
  assert.match(result.evals[0].bestUci, /^[a-h][1-8][a-h][1-8][qrbn]?$/);
  assert.deepEqual(progress, [33, 67, 100]);
});
