import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { createAuth } from './auth.js';
import { createGameService } from './games.js';
import { createAnalysisService } from './analysis.js';
import { createChallenges } from './matchmaking.js';
import { createRealtime } from './realtime.js';
import { arenaRoutes } from './routes.js';
import { ArenaError, errorHandler, notFound, ok } from './http.js';

const frontendDir = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
const frontendIndex = fileURLToPath(new URL('../../frontend/dist/index.html', import.meta.url));
const reservedPaths = /^\/(?:api|socket\.io|health|assets|stockfish)(?:\/|$)/i;

export function createArena(config) {
  const app = express();
  const server = createServer(app);
  app.disable('x-powered-by');
  if (config.TRUST_PROXY) app.set('trust proxy', config.TRUST_PROXY);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
        upgradeInsecureRequests: null,
      },
    },
  }));
  app.use(cors({ origin: config.origins, exposedHeaders: ['Content-Disposition'] }));
  const serveFrontend = existsSync(frontendIndex);
  if (serveFrontend) app.use(express.static(frontendDir));
  app.use(express.json({ limit: '32kb' }));
  app.use(rateLimit({
    windowMs: 60 * 1000, limit: 400, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (req, res, next) => next(new ArenaError(429, 'RATE_LIMITED', 'Try again in a minute.')),
  }));
  app.get('/health', (req, res) => {
    const database = mongoose.connection.readyState === 1 ? 'connected' : 'unavailable';
    if (database !== 'connected') throw new ArenaError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.');
    ok(res, { status: 'ok', database });
  });

  const realtime = createRealtime(server, config);
  const auth = createAuth(config, realtime.disconnectSession);
  const games = createGameService(config, realtime.publish);
  const queue = realtime.bind(auth, games);
  const analysis = createAnalysisService(config);
  const challenges = createChallenges(games, realtime.notifyUser);
  app.use('/api/v1', arenaRoutes({ auth, games, analysis, challenges, realtime, config }));
  if (serveFrontend) {
    app.get(/.*/, (req, res, next) => {
      if (reservedPaths.test(req.path) || extname(req.path) || !req.accepts('html')) return next();
      res.sendFile(frontendIndex);
    });
  }
  app.use((req, res, next) => next(notFound()));
  app.use(errorHandler);

  const ticks = new Set();
  let closed = false;
  function interval(run, ms) {
    let pending;
    const timer = setInterval(() => {
      if (pending) return;
      pending = run().catch(console.error).finally(() => { ticks.delete(pending); pending = undefined; });
      ticks.add(pending);
    }, ms);
    timer.unref();
    return timer;
  }
  const timers = [interval(games.expireDue, 250), interval(queue.tick, 1000)];

  async function close() {
    if (closed) return;
    closed = true;
    for (const timer of timers) clearInterval(timer);
    await realtime.io.close();
    await Promise.all([...ticks, analysis.drain()]);
  }
  return { server, app, close };
}
