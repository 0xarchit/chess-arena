import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { extname, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { createAuth } from './auth.js';
import { createGameService, isPublicGame } from './games.js';
import { createAnalysisService } from './analysis.js';
import { createChallenges } from './matchmaking.js';
import { createRealtime } from './realtime.js';
import { createDeadlineScheduler } from './deadlines.js';
import { createTelemetry } from './telemetry.js';
import { createPublicCache } from './public-cache.js';
import { arenaRoutes } from './routes.js';
import { ArenaError, errorHandler, notFound, ok } from './http.js';

const frontendDir = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
const frontendIndex = fileURLToPath(new URL('../../frontend/dist/index.html', import.meta.url));
const reservedPaths = /^\/(?:api|socket\.io|health|livez|readyz|assets|stockfish|arena)(?:\/|$)/i;
const versionedAsset = /^(?:assets\/[^/]+-[\w-]{8}\.[\w.]+|stockfish\/\d+\.\d+\.\d+\/stockfish\.(?:js|wasm))$/;
const assetPath = /^\/(?:(?:assets|arena|stockfish)(?:\/|$)|favicon\.svg$)/i;
const engineNotice = /^\/stockfish\/(?:Copying|SOURCE)\.txt$/i;

function originOf(value) {
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
}

function protectAssets(origins) {
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    let pathname;
    try {
      pathname = posix.normalize(`/${decodeURIComponent(req.path).replaceAll('\\', '/')}`);
    } catch {
      return next();
    }
    if (!assetPath.test(pathname) || engineNotice.test(pathname)) return next();

    res.vary('Sec-Fetch-Site').vary('Origin').vary('Referer');
    const site = req.get('Sec-Fetch-Site');
    if (site === 'same-origin') return next();

    const requester = originOf(req.get('Origin') ?? req.get('Referer'));
    const localOrigin = originOf(`${req.protocol}://${req.get('Host')}`);
    if (requester && (requester === localOrigin || origins.includes(requester))) {
      if (requester !== localOrigin) res.set('Cross-Origin-Resource-Policy', 'cross-origin');
      return next();
    }
    res.set('Cache-Control', 'no-store');
    next(new ArenaError(403, 'ASSET_ORIGIN', 'This asset is served to Chess Arena pages.'));
  };
}

export function createArena(config) {
  const app = express();
  const server = createServer(app);
  const telemetry = createTelemetry(config);
  const publicCache = createPublicCache(config.VALKEY_URL, telemetry);
  let ready = false;
  let closing;
  app.disable('x-powered-by');
  if (config.TRUST_PROXY) app.set('trust proxy', config.TRUST_PROXY);
  app.use(helmet({
    referrerPolicy: { policy: 'strict-origin' },
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
        upgradeInsecureRequests: null,
      },
    },
  }));
  app.use(cors({ origin: config.origins, exposedHeaders: ['Content-Disposition', 'X-Arena-Cache'] }));
  const serveFrontend = existsSync(frontendIndex);
  if (serveFrontend) {
    app.use(protectAssets(config.origins));
    app.use(express.static(frontendDir, {
      setHeaders(res, filename) {
        if (versionedAsset.test(relative(frontendDir, filename).split(sep).join('/'))) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }));
  }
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
  app.get('/livez', (_req, res) => ok(res, { status: 'ok' }));
  app.get('/readyz', (_req, res) => {
    if (!ready || mongoose.connection.readyState !== 1) {
      throw new ArenaError(503, 'NOT_READY', 'The arena is not ready.');
    }
    ok(res, { status: 'ready' });
  });
  app.use('/api/v1', (_req, _res, next) => next(ready ? undefined :
    new ArenaError(503, 'NOT_READY', 'The arena is not ready.')));

  const realtime = createRealtime(server, config, () => ready, telemetry.observe);
  const auth = createAuth(config, realtime.disconnectSession, publicCache, realtime.disconnectUser);
  const games = createGameService(config, result => {
    const { game, moved, started, ended, voided, takeback, visibilityChanged } = result;
    if (visibilityChanged) publicCache.invalidateLiveVisibility();
    else if (isPublicGame(game) && (moved || started || ended || voided || takeback?.type === 'accept')) {
      publicCache.invalidate('live');
    }
    if (game.rated && (ended || voided)) publicCache.invalidate('leaderboard');
    return realtime.publish(result);
  }, game => deadlines.track(game));
  const deadlines = createDeadlineScheduler({
    load: games.loadDeadlines, expire: games.expire, observe: telemetry.observe, failure: telemetry.failure,
  });
  const queue = realtime.bind(auth, games);
  const analysis = createAnalysisService(config, telemetry);
  const challenges = createChallenges(games, realtime.notifyUser);
  app.use('/api/v1', arenaRoutes({ auth, games, analysis, challenges, realtime, config, publicCache }));
  if (serveFrontend) {
    app.get(/.*/, (req, res, next) => {
      if (reservedPaths.test(req.path) || extname(req.path) || !req.accepts('html')) return next();
      res.sendFile(frontendIndex);
    });
  }
  app.use((req, res, next) => next(notFound()));
  app.use(errorHandler);

  let matching;
  const timer = setInterval(() => {
    if (!ready || matching || !queue.size()) return;
    matching = queue.tick().catch(error => {
      telemetry.failure('matchmaking');
      console.error('Matchmaking tick failed:', error.name);
    }).finally(() => { matching = undefined; });
  }, 1000);
  timer.unref();

  async function start() {
    await deadlines.initialise();
    ready = !closing;
    if (ready) analysis.start();
  }

  function close() {
    if (closing) return closing;
    ready = false;
    clearInterval(timer);
    publicCache.close();
    closing = (async () => {
      await realtime.io.close();
      await Promise.all([matching, deadlines.close(), realtime.drain(), analysis.drain()]);
      await telemetry.close();
    })();
    return closing;
  }
  return { server, app, start, close, games };
}
