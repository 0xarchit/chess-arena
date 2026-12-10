import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { Analysis, Game, ReviewJob } from './db.js';
import { ArenaError } from './http.js';

const leaseMs = 90000;
const maxAttempts = 3;
const queueLimit = 10;
const pending = ['QUEUED', 'RUNNING'];
const after = ms => new Date(Date.now() + ms);

function ready(gameId) {
  return Analysis.findOne({ gameId }).select('-_id -__v -updatedAt').lean();
}

export function createReviewQueue({ engine, depth, analyzeGame, playable, flagExceptionalAccuracy, telemetry }) {
  let scheduling = Promise.resolve();
  let running = false;
  let active;
  let timer;
  let restart = false;
  let controller;

  async function enqueue(gameId, id) {
    const cached = await ready(gameId);
    if (cached) return { status: 'READY', ...cached };
    const existing = await ReviewJob.findById(id).lean();
    if (existing && (existing.status !== 'FAILED' || +existing.dueAt > Date.now())) return existing;
    const queued = await ReviewJob.countDocuments({ status: { $in: pending } });
    if (queued >= queueLimit) {
      throw new ArenaError(429, 'ANALYSIS_QUEUE_FULL', 'The review queue is full. Try again shortly.');
    }
    let job;
    if (existing) {
      job = await ReviewJob.findOneAndUpdate({ _id: id, status: 'FAILED', dueAt: { $lte: new Date() } }, {
        $set: { status: 'QUEUED', dueAt: new Date(), attempts: 0, progress: 0 },
        $unset: { expiresAt: 1, lease: 1 },
      }, { returnDocument: 'after' }).lean();
      if (!job) return ReviewJob.findById(id).lean();
    } else {
      job = await ReviewJob.findOneAndUpdate({ _id: id }, {
        $setOnInsert: { gameId, engine, depth, status: 'QUEUED', attempts: 0, progress: 0, dueAt: new Date() },
      }, { upsert: true, returnDocument: 'after' }).lean();
    }
    telemetry?.observe('review_queue_size', queued + 1);
    return job;
  }

  async function request(game, submit) {
    if (!playable(game)) throw new ArenaError(409, 'GAME_NOT_FINISHED', 'Review becomes available after the game.');
    const gameId = game.id;
    const cached = await ready(gameId);
    if (cached) return { status: 'READY', ...cached };
    const id = `${gameId}:${engine}`;
    let job = await ReviewJob.findOne({ gameId, status: { $in: pending } }).sort({ createdAt: 1 }).lean();
    if (!job && submit) {
      const operation = scheduling.then(() => enqueue(gameId, id));
      scheduling = operation.catch(() => {});
      job = await operation;
    }
    if (!job) job = await ReviewJob.findById(id).lean();
    if (!job) {
      const completed = await ready(gameId);
      if (completed) return { status: 'READY', ...completed };
      throw new ArenaError(404, 'ANALYSIS_NOT_FOUND', 'No analysis has been requested.');
    }
    if (job.status === 'READY') return job;
    if (submit) wake();
    return { gameId, status: job.status, progress: job.progress };
  }

  async function processJob(job, signal) {
    const owner = { _id: job._id, status: 'RUNNING', lease: job.lease };
    const owned = () => ({ ...owner, dueAt: { $gt: new Date() } });
    let renewedAt = Date.now();
    try {
      const game = await Game.findById(job.gameId);
      if (!game || !playable(game)) throw new Error('Review game is unavailable.');
      if (await ready(job.gameId)) {
        await ReviewJob.deleteOne(owned());
        return;
      }
      const result = await analyzeGame(game, job.depth, async progress => {
        signal.throwIfAborted();
        if (progress !== 100 && Date.now() - renewedAt < 2000) return;
        const update = await ReviewJob.updateOne(owned(), { progress, dueAt: after(leaseMs) });
        if (!update.matchedCount) throw new Error('Review lease expired.');
        renewedAt = Date.now();
      }, signal);
      signal.throwIfAborted();
      const saved = await mongoose.connection.transaction(async session => {
        const removed = await ReviewJob.deleteOne(owned(), { session });
        if (!removed.deletedCount) return false;
        const now = new Date();
        await Analysis.updateOne({ gameId: job.gameId }, {
          $setOnInsert: { gameId: job.gameId, ...result, createdAt: now, updatedAt: now },
        }, { upsert: true, session, timestamps: false });
        return true;
      });
      if (saved) await flagExceptionalAccuracy(game).catch(error => console.error('Review moderation failed:', error.name));
    } catch (error) {
      if (signal.aborted) {
        await ReviewJob.updateOne(owner, {
          $set: { status: 'QUEUED', progress: 0, dueAt: new Date() },
          $unset: { lease: 1 }, $inc: { attempts: -1 },
        });
        return;
      }
      telemetry?.failure('analysis');
      console.error('Stockfish review attempt failed:', error.name);
      const retry = job.attempts < maxAttempts;
      await ReviewJob.updateOne(owned(), {
        $set: retry ? { status: 'QUEUED', dueAt: after(job.attempts * 5000), progress: 0 } : failure(),
        $unset: { lease: 1 },
      });
    }
  }

  function failure() {
    return { status: 'FAILED', dueAt: after(30000), expiresAt: after(86400000) };
  }

  async function drainQueue() {
    while (running) {
      const now = new Date();
      const due = { status: { $in: pending }, dueAt: { $lte: now } };
      await ReviewJob.updateMany({ ...due, attempts: { $gte: maxAttempts } }, {
        $set: failure(), $unset: { lease: 1 },
      });
      const job = await ReviewJob.findOneAndUpdate({ ...due, attempts: { $lt: maxAttempts } }, {
        $set: { status: 'RUNNING', progress: 0, dueAt: after(leaseMs), lease: randomUUID() },
        $inc: { attempts: 1 },
      }, { sort: { dueAt: 1, createdAt: 1 }, returnDocument: 'after' }).lean();
      if (!job) {
        const next = await ReviewJob.findOne({ status: { $in: pending } }).sort({ dueAt: 1 }).select('dueAt').lean();
        if (next) schedule(+next.dueAt - Date.now());
        return;
      }
      telemetry?.observe('review_wait', Date.now() - +job.createdAt);
      controller = new AbortController();
      if (!running) controller.abort();
      await processJob(job, controller.signal);
      controller = undefined;
      telemetry?.observe('review_queue_size', await ReviewJob.countDocuments({ status: { $in: pending } }));
    }
  }

  function schedule(delay) {
    if (!running) return;
    clearTimeout(timer);
    timer = setTimeout(wake, Math.max(10, delay));
    timer.unref();
  }

  function wake() {
    if (!running) return;
    clearTimeout(timer);
    if (active) {
      restart = true;
      return;
    }
    active = drainQueue().catch(error => {
      telemetry?.failure('analysis');
      console.error('Review queue failed:', error.name);
      schedule(5000);
    }).finally(() => {
      active = undefined;
      if (restart) {
        restart = false;
        wake();
      }
    });
  }

  return {
    request,
    start() { running = true; wake(); },
    async drain() {
      running = false;
      clearTimeout(timer);
      controller?.abort();
      await Promise.all([active, scheduling]);
    },
  };
}
