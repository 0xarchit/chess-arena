import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { Chess } from 'chess.js';
import { Analysis, Game, User } from './db.js';
import { ArenaError } from './http.js';
import { sideOf } from './chess.js';

const require = createRequire(import.meta.url);
const stockfish = join(dirname(require.resolve('stockfish/package.json')), 'bin', 'stockfish-19-lite-single.js');
const classifications = [
  [5, 'Best'], [20, 'Excellent'], [50, 'Good'], [100, 'Inaccuracy'], [200, 'Mistake'], [Infinity, 'Blunder'],
];
const winPercent = cp => 100 / (1 + Math.exp(-0.00368208 * cp));
const centipawns = evaluation => evaluation.cp ?? Math.sign(evaluation.mate) * (10000 - Math.abs(evaluation.mate));
const playable = game => ['FINISHED', 'VOIDED'].includes(game.status);

export function scoreReview(evals, initialFen) {
  const first = new Chess(initialFen).turn();
  const bySide = { w: [], b: [] };
  const moves = [];
  for (let ply = 1; ply < evals.length; ply++) {
    const side = ply % 2 === 1 ? first : first === 'w' ? 'b' : 'w';
    const sign = side === 'w' ? 1 : -1;
    const before = centipawns(evals[ply - 1]) * sign;
    const after = centipawns(evals[ply]) * sign;
    const loss = Math.max(0, before - after);
    const percentLoss = Math.max(0, winPercent(before) - winPercent(after));
    const accuracy = Math.round(10 * Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * percentLoss) - 3.1669))) / 10;
    moves.push({ ply, loss: loss / 100, label: classifications.find(([max]) => loss <= max)[1], accuracy });
    bySide[side].push(accuracy);
  }
  const average = values => values.length ? Math.round(10 * values.reduce((a, b) => a + b, 0) / values.length) / 10 : null;
  return { classifications: moves, accuracy: { w: average(bySide.w), b: average(bySide.b) } };
}

function createEngine() {
  const child = spawn(process.execPath, [stockfish], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  const lines = createInterface({ input: child.stdout });
  let current;
  let fatal;
  function fail(error) {
    fatal = error;
    current?.reject(error);
  }
  child.on('error', fail);
  child.stdin.on('error', fail);
  child.on('exit', () => fail(new Error('Stockfish exited.')));
  lines.on('line', line => current?.accept(line));
  async function send(command, accept) {
    if (fatal) throw fatal;
    let timer;
    try {
      return await new Promise((resolve, reject) => {
        current = { accept: line => accept(line, resolve), reject };
        timer = setTimeout(() => reject(new Error('Stockfish command timed out.')), 30000);
        child.stdin.write(command + '\n');
      });
    } finally {
      clearTimeout(timer);
      current = undefined;
    }
  }
  return {
    async init() {
      await send('uci', (line, done) => { if (line === 'uciok') done(); });
      await send('setoption name Hash value 16\nisready', (line, done) => { if (line === 'readyok') done(); });
    },
    async evaluate(board, ply, depth, initialFen, moves) {
      const sign = board.turn() === 'w' ? 1 : -1;
      if (board.isCheckmate()) return { ply, mate: -sign, pv: [] };
      if (board.isGameOver()) return { ply, cp: 0, pv: [] };
      let evaluation;
      const sequence = moves.length ? ` moves ${moves.join(' ')}` : '';
      return send(`position fen ${initialFen}${sequence}\ngo depth ${depth}`, (line, done) => {
        const score = /^info depth \d+ .*?score (cp|mate) (-?\d+)\s+.*?\bpv\s+(.+)$/.exec(line);
        if (score && !line.includes('lowerbound') && !line.includes('upperbound')) {
          evaluation = { ply, [score[1]]: sign * Number(score[2]), pv: score[3].trim().split(/\s+/) };
        }
        const best = /^bestmove (\S+)/.exec(line);
        if (best) done(evaluation ? { ...evaluation, bestUci: best[1] } : null);
      });
    },
    close() {
      child.kill();
      lines.close();
    },
  };
}

export async function analyzeGame(game, depth, onProgress = () => {}) {
  const engine = createEngine();
  const board = new Chess(game.initialFen);
  const moves = [];
  const evals = [];
  try {
    await engine.init();
    for (let ply = 0; ply <= game.moves.length; ply++) {
      if (ply) {
        const move = game.moves[ply - 1];
        board.move(move.san, { strict: true });
        moves.push(move.uci);
      }
      const evaluation = await engine.evaluate(board, ply, depth, game.initialFen, moves);
      if (!evaluation) throw new Error('Stockfish did not return an evaluation.');
      evals.push(evaluation);
      onProgress(Math.round(100 * (ply + 1) / (game.moves.length + 1)));
    }
    return { evals, depth, ...scoreReview(evals, game.initialFen) };
  } finally {
    engine.close();
  }
}

async function flagExceptionalAccuracy(game) {
  if (!game.rated || game.status !== 'FINISHED') return;
  for (const userId of [game.white, game.black]) {
    const rated = await Game.find({
      rated: true, status: 'FINISHED', $or: [{ white: userId }, { black: userId }],
    }).sort({ endedAt: -1, _id: -1 }).limit(5).select('white black').lean();
    if (rated.length < 5) continue;
    const reviews = await Analysis.find({ gameId: { $in: rated.map(({ _id }) => String(_id)) } }).select('gameId accuracy').lean();
    const accuracyById = new Map(reviews.map(review => [review.gameId, review.accuracy]));
    if (rated.every(item => accuracyById.get(String(item._id))?.[sideOf(item, userId)] > 95)) {
      await User.updateOne({ _id: userId }, { $set: { flagged: true } });
    }
  }
}

export function createAnalysisService(config, telemetry) {
  const jobs = new Map();
  let active = Promise.resolve();

  async function request(game, enqueue) {
    if (!playable(game)) throw new ArenaError(409, 'GAME_NOT_FINISHED', 'Review becomes available after the game.');
    const cached = await Analysis.findOne({ gameId: game.id }).select('-_id -__v -updatedAt').lean();
    if (cached) return { status: 'READY', ...cached };
    let job = jobs.get(game.id);
    if (!enqueue) {
      if (!job) throw new ArenaError(404, 'ANALYSIS_NOT_FOUND', 'No analysis has been requested.');
      const { gameId, status, progress } = job;
      return { gameId, status, progress };
    }
    if (!job || job.status === 'FAILED') {
      for (const [id, entry] of jobs) {
        if (entry.status === 'FAILED' && (entry.retryUntil < Date.now() || id === game.id)) jobs.delete(id);
      }
      if ([...jobs.values()].filter(entry => entry.status !== 'FAILED').length >= 10) {
        throw new ArenaError(429, 'ANALYSIS_QUEUE_FULL', 'The review queue is full. Try again shortly.');
      }
      if (jobs.size >= 100) {
        const oldestFailure = [...jobs].find(([, entry]) => entry.status === 'FAILED');
        if (oldestFailure) jobs.delete(oldestFailure[0]);
      }
      job = { gameId: game.id, status: 'QUEUED', progress: 0 };
      jobs.set(game.id, job);
      telemetry?.observe('review_queue_size', [...jobs.values()].filter(entry => entry.status !== 'FAILED').length);
      active = active.then(async () => {
        job.status = 'RUNNING';
        try {
          const analysis = await analyzeGame(game, config.ANALYSIS_DEPTH, progress => { job.progress = progress; });
          await Analysis.updateOne({ gameId: game.id }, { $setOnInsert: { gameId: game.id, ...analysis } }, { upsert: true });
          jobs.delete(game.id);
          try { await flagExceptionalAccuracy(game); } catch (error) { console.error(error); }
        } catch (error) {
          telemetry?.failure('analysis');
          console.error(error);
          job.status = 'FAILED';
          job.retryUntil = Date.now() + 3600000;
        }
        telemetry?.observe('review_queue_size', [...jobs.values()].filter(entry => entry.status !== 'FAILED').length);
      });
    }
    const { gameId, status, progress } = job;
    return { gameId, status, progress };
  }

  return { request, drain: () => active };
}

const pieceNames = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };

function engineLine(fen, variation) {
  const board = new Chess(fen);
  const line = [];
  for (const uci of variation.slice(0, 6)) {
    try {
      line.push(board.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }));
    } catch {
      break;
    }
  }
  return line;
}

export async function explainMove(game, ply, config) {
  if (!playable(game)) throw new ArenaError(409, 'GAME_NOT_FINISHED', 'Review becomes available after the game.');
  const move = game.moves[ply - 1];
  if (!move) throw new ArenaError(404, 'MOVE_NOT_FOUND', 'Move not found.');
  const review = await Analysis.findOne({ gameId: game.id }).lean();
  if (!review) throw new ArenaError(409, 'ANALYSIS_NOT_READY', 'Run the review first.');
  const fenBefore = ply === 1 ? game.initialFen : game.moves[ply - 2].fen;
  const before = review.evals[ply - 1];
  const after = review.evals[ply];
  const classification = review.classifications[ply - 1];
  const preferred = engineLine(fenBefore, before.pv);
  const playedLine = engineLine(move.fen, after.pv);
  const response = playedLine[0];
  const reply = response ? {
    san: response.san,
    captures: pieceNames[response.captured] ?? null,
    checkmate: response.san.endsWith('#'),
  } : null;
  const facts = {
    fenBefore, ply, played: move.san, best: preferred[0]?.san ?? null,
    pv: preferred.map(step => step.san), playedLine: playedLine.map(step => step.san), reply,
    evalBefore: before, evalAfter: after, classification,
  };
  const sentences = [`${move.san} was rated ${classification.label.toLowerCase()}.`];
  if (reply && classification.loss > 0) {
    if (reply.checkmate) sentences.push(`The opponent can checkmate with ${reply.san}.`);
    else if (reply.captures) sentences.push(`The opponent can capture a ${reply.captures} with ${reply.san}.`);
    else sentences.push(`Stockfish's reply is ${reply.san}.`);
  }
  if (facts.best && facts.best !== move.san) {
    sentences.push(`Stockfish preferred ${facts.best}. The suggested line is ${facts.pv.join(' ')}.`);
  }
  sentences.push(`The evaluation loss was ${classification.loss.toFixed(2)} pawns.`);
  const fallback = sentences.join(' ');
  if (!config.AI_API_KEY) return { explanation: fallback, source: 'engine', facts };

  try {
    const response = await fetch(config.AI_API_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.AI_API_KEY}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        model: config.AI_MODEL,
        messages: [
          { role: 'system', content: 'Explain the chess decision to a 1200-rated player in at most 80 words. Use only the supplied engine facts. Compare the line after the played move (playedLine) with the suggested line (pv). Mention only supplied SAN moves. Use reply only for its reported capture or mate. Describe the change from the mover’s perspective. With limited tactical evidence, use the numerical comparison and suggested line.' },
          { role: 'user', content: JSON.stringify(facts) },
        ],
      }),
    });
    if (response.ok) {
      const output = (await response.json()).choices?.[0]?.message?.content?.trim();
      if (output && output.split(/\s+/).length <= 80) return { explanation: output, source: 'coach', facts };
    }
  } catch (error) {
    console.warn('Coach provider request failed:', error.name);
  }
  return { explanation: fallback, source: 'engine', facts };
}

export async function reviewSummary(game) {
  if (!playable(game)) throw new ArenaError(409, 'GAME_NOT_FINISHED', 'Review becomes available after the game.');
  const review = await Analysis.findOne({ gameId: game.id }).lean();
  if (!review) throw new ArenaError(409, 'ANALYSIS_NOT_READY', 'Run the review first.');
  const moments = [...review.classifications].sort((a, b) => b.loss - a.loss || a.ply - b.ply).slice(0, 3)
    .map(({ ply, label, loss }) => ({
      ply, label, loss, played: game.moves[ply - 1].san, bestUci: review.evals[ply - 1].bestUci,
    }));
  const biggest = moments[0];
  const practice = biggest?.bestUci
    ? `Replay ply ${biggest.ply}. Compare the engine's best move with ${biggest.played} before looking at the suggested line.`
    : 'Replay the opening and pause before each move to consider two candidate moves.';
  return { moments, practice };
}

export async function personalPuzzles(userId) {
  const games = await Game.find({
    status: 'FINISHED', $or: [{ white: userId }, { black: userId }],
  }).sort({ endedAt: -1 }).limit(20).lean();
  const reviews = await Analysis.find({ gameId: { $in: games.map(game => String(game._id)) } }).lean();
  const byId = new Map(reviews.map(review => [review.gameId, review]));
  const puzzles = [];
  for (const game of games) {
    const gameId = String(game._id);
    const review = byId.get(gameId);
    const side = sideOf(game, userId);
    for (const { ply, label } of review?.classifications ?? []) {
      if (label !== 'Blunder' || game.moves[ply - 1]?.by !== side || !review.evals[ply - 1]?.bestUci) continue;
      const fen = ply === 1 ? game.initialFen : game.moves[ply - 2].fen;
      puzzles.push({ gameId, ply, fen, colour: side });
      if (puzzles.length === 20) return puzzles;
    }
  }
  return puzzles;
}

export async function solvePuzzle(game, userId, ply, uci) {
  const side = sideOf(game, userId);
  if (!side || game.status !== 'FINISHED' || game.moves[ply - 1]?.by !== side) {
    throw new ArenaError(404, 'PUZZLE_NOT_FOUND', 'Puzzle not found.');
  }
  const review = await Analysis.findOne({ gameId: game.id }).lean();
  const bestUci = review?.evals[ply - 1]?.bestUci;
  if (review?.classifications[ply - 1]?.label !== 'Blunder' || !bestUci) {
    throw new ArenaError(404, 'PUZZLE_NOT_FOUND', 'Puzzle not found.');
  }
  return { correct: uci === bestUci };
}
