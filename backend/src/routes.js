import { Router } from 'express';
import { z } from 'zod';
import { account, forbidden, usernameInput } from './auth.js';
import { pgnOf, sideOf } from './chess.js';
import { Game, Rating, Report, User } from './db.js';
import { gameView, gameVisibility, isPublicGame, playerView, playerViews, publicGameFilter, snapshot } from './games.js';
import { explainMove, personalPuzzles, reviewSummary, solvePuzzle } from './analysis.js';
import { friendRoutes } from './friends.js';
import { moderationRoutes } from './moderation.js';
import { ArenaError, category, colour, escapeRegex, moveInput, notFound, objectId, ok, pageInput, paginate, timeControl } from './http.js';

const live = ['WAITING', 'ACTIVE'];
const completed = ['FINISHED', 'VOIDED', 'ABORTED'];
const invitationToken = z.string().regex(/^[\w-]{32}$/);
const aiInput = z.object({ level: z.number().int().min(1).max(8), colour, timeControl });
const challengeInput = z.object({ timeControl, colour, rated: z.boolean().default(false), to: usernameInput.optional() });
const summaryFields = 'white black mode status rated timeControl result endReason ratingDelta createdAt endedAt spectatorConsent.w spectatorConsent.b';
const liveProjection = Object.fromEntries(`${summaryFields} fen turn`.split(' ').map(field => [field, 1]));

async function findUser(username) {
  const user = await User.findOne({ usernameKey: usernameInput.parse(username).toLowerCase(), role: 'PLAYER', isBanned: false });
  if (!user) throw notFound('Player not found.');
  return user;
}

async function matchingPlayerIds(search) {
  const players = await User.find({ usernameKey: { $regex: escapeRegex(search.toLowerCase()) }, role: 'PLAYER' })
    .select('_id').lean();
  return players.map(player => String(player._id));
}

function gameOrder(sort) {
  const direction = sort === 'createdAt' ? 1 : -1;
  return { createdAt: direction, _id: direction };
}

function summary(game, players, viewerId) {
  const { mode, status, rated, timeControl, result, endReason, createdAt, endedAt, ratingDelta } = game;
  const listing = {
    id: String(game._id), white: playerView(players, game.white, timeControl.category),
    black: playerView(players, game.black, timeControl.category), mode, status, rated, timeControl,
    result, reason: endReason, createdAt, endedAt, ratingDelta, visibility: gameVisibility(game),
  };
  if (viewerId) {
    Object.assign(listing, { colour: sideOf(game, viewerId), moveNo: game.moves?.length ?? 0,
      deadlineAt: game.deadlineAt, aiLevel: game.aiLevel });
  }
  return listing;
}

export function arenaRoutes({ auth, games, analysis, challenges, realtime, config, publicCache, rateLimits }) {
  const routes = Router();
  let coachCalls = 0;
  async function readableGame(req, id = objectId.parse(req.params.id)) {
    const game = await games.load(id);
    const user = req.auth?.user;
    if (sideOf(game, user?.id) || isPublicGame(game) || (game.mode !== 'AI' && user?.role === 'ADMIN')) return game;
    throw notFound('Game not found.');
  }

  routes.use('/auth', auth.routes);
  routes.use('/friends', friendRoutes(auth, realtime.notifyUser));
  routes.get('/platform', rateLimits.guest, (req, res) => ok(res, { onlinePlayers: realtime.online() }));
  routes.use(['/games', '/challenges', '/users', '/coach/explain'], (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  routes.get('/games/live', rateLimits.guest, async (req, res) => {
    const query = pageInput.parse(req.query);
    const { page, limit, search, sort } = query;
    const load = async () => {
      const filter = { ...publicGameFilter, status: { $in: live }, deadlineAt: { $gt: new Date() } };
      if (search) {
        const ids = await matchingPlayerIds(search);
        filter.$or = [{ white: { $in: ids } }, { black: { $in: ids } }];
      }
      const [games, total] = await Promise.all([
        Game.aggregate([
          { $match: filter }, { $sort: gameOrder(sort) }, { $skip: (page - 1) * limit }, { $limit: limit },
          { $project: { ...liveProjection, deadlineAt: 1, moveNo: { $size: { $ifNull: ['$moves', []] } },
            positionRevision: { $size: { $ifNull: ['$takebacks', []] } },
            lastUci: { $arrayElemAt: ['$moves.uci', -1] } } },
        ]),
        Game.countDocuments(filter),
      ]);
      const players = await playerViews(games);
      return {
        page, limit, total, totalPages: Math.ceil(total / limit),
        items: games.map(({ fen, turn, moveNo, positionRevision, deadlineAt, lastUci, ...game }) => ({
          ...summary(game, players), fen, turn, moveNo, positionRevision, deadlineAt,
          lastMove: lastUci ? { from: lastUci.slice(0, 2), to: lastUci.slice(2, 4) } : null,
        })),
      };
    };
    const cacheable = page === 1 && limit === 20 && !search && sort === '-createdAt';
    for (;;) {
      const revision = publicCache.liveRevision;
      const { data, status } = await publicCache.read('live', cacheable ? '' : undefined, 5, load);
      if (revision !== publicCache.liveRevision) continue;
      const previews = data.items.map(publicCache.livePreview);
      if (previews.some(item => new Date(item.deadlineAt).getTime() <= Date.now())) {
        publicCache.invalidate('live');
        continue;
      }
      publicCache.recordOutcome('live', status);
      res.set('X-Arena-Cache', status);
      return ok(res, { ...data, items: previews.map(({ positionRevision, deadlineAt, ...game }) => ({
        ...game, viewers: realtime.viewers(game.id),
      })) });
    }
  });
  routes.get('/games/active', auth.player, async (req, res) => {
    const userId = req.auth.user.id;
    const query = pageInput.extend({
      mode: z.enum(['MATCHMAKING', 'CHALLENGE', 'AI']).optional(),
    }).parse(req.query);
    const filter = { $or: [{ white: userId }, { black: userId }], status: { $in: live }, deadlineAt: { $gt: new Date() } };
    if (query.mode) filter.mode = query.mode;
    const page = await paginate(Game, filter, query, gameOrder(query.sort),
      `${summaryFields} moves.uci deadlineAt aiLevel`);
    const players = await playerViews(page.items);
    ok(res, { ...page, items: page.items.map(game => summary(game, players, userId)) });
  });
  routes.post('/games/ai', auth.player, async (req, res) => {
    const input = aiInput.parse(req.body);
    const game = await games.create({
      first: req.auth.user.id, second: 'AI', label: input.timeControl, rated: false,
      mode: 'AI', colour: input.colour, aiLevel: input.level,
    });
    ok(res, await snapshot(game, req.auth.user.id), 201);
  });
  routes.post('/games/ai/:id/moves', auth.player, async (req, res) => {
    const game = await games.move(objectId.parse(req.params.id), req.auth.user.id, moveInput.parse(req.body), true);
    ok(res, await snapshot(game, req.auth.user.id));
  });
  routes.post('/games/ai/:id/:action', auth.player, async (req, res) => {
    const action = z.enum(['resign', 'abort']).parse(req.params.action);
    const game = await games.action(objectId.parse(req.params.id), req.auth.user.id, action, true);
    ok(res, await snapshot(game, req.auth.user.id));
  });
  routes.patch('/games/:id/visibility', auth.player, async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { allowed } = z.object({ allowed: z.boolean() }).parse(req.body);
    const userId = req.auth.user.id;
    const game = await games.setSpectatorConsent(id, userId, allowed);
    ok(res, gameVisibility(game, userId));
  });
  routes.get('/games/:id/pgn', auth.optional, async (req, res) => {
    const game = await readableGame(req);
    const players = await playerViews([game]);
    const { white, black } = gameView(game, players);
    res.attachment(`${game.id}.pgn`).type('application/x-chess-pgn').send(pgnOf(game, white.username, black.username));
  });
  routes.get('/games/:id', auth.optional, async (req, res) => {
    const game = await readableGame(req);
    ok(res, gameView(game, await playerViews([game]), req.auth?.user.id));
  });

  routes.post('/challenges', auth.player, async (req, res) =>
    ok(res, await challenges.create(req.auth.user.id, challengeInput.parse(req.body)), 201));
  routes.get('/challenges', auth.player, async (req, res) => {
    const query = pageInput.extend({ direction: z.enum(['INCOMING', 'OUTGOING']).default('INCOMING') }).parse(req.query);
    ok(res, await challenges.list(req.auth.user.id, query));
  });
  routes.get('/challenges/:token', auth.optional, async (req, res) =>
    ok(res, await challenges.inspect(invitationToken.parse(req.params.token), req.auth?.user.id)));
  routes.post('/challenges/:token/accept', auth.player, async (req, res) =>
    ok(res, await challenges.accept(invitationToken.parse(req.params.token), req.auth.user.id)));
  routes.post('/challenges/:token/:decision', auth.player, async (req, res) => {
    const token = invitationToken.parse(req.params.token);
    const decision = z.enum(['cancel', 'decline']).parse(req.params.decision);
    ok(res, await challenges.close(token, req.auth.user.id, decision));
  });

  routes.get('/users/:username', auth.optional, async (req, res) => {
    const user = await findUser(req.params.username);
    const ratingHistory = {};
    await Promise.all(['bullet', 'blitz', 'rapid'].map(async key => {
      const entries = await Rating.find({ userId: user.id, category: key }).sort({ at: -1, _id: -1 })
        .limit(200).select('rating at gameId -_id').lean();
      ratingHistory[key] = entries.reverse();
    }));
    if (req.auth?.user.id !== user.id) {
      const points = Object.values(ratingHistory).flat();
      const ids = [...new Set(points.map(point => point.gameId).filter(Boolean))];
      const publicGames = ids.length ? await Game.find({ _id: { $in: ids }, ...publicGameFilter }).select('_id').lean() : [];
      const publicIds = new Set(publicGames.map(game => String(game._id)));
      for (const point of points) {
        if (!publicIds.has(point.gameId)) delete point.gameId;
      }
    }
    ok(res, { ...account(user), ratingHistory });
  });
  routes.get('/users/:username/games', auth.optional, async (req, res) => {
    const user = await findUser(req.params.username);
    const query = pageInput.extend({
      category: category.optional(), mode: z.enum(['MATCHMAKING', 'CHALLENGE', 'AI']).optional(),
    }).parse(req.query);
    const participant = [{ white: user.id }, { black: user.id }];
    let sides = participant;
    if (query.search) {
      const opponents = await matchingPlayerIds(query.search);
      if ('stockfish'.includes(query.search.toLowerCase())) opponents.push('AI');
      if ('deleted player'.includes(query.search.toLowerCase())) {
        const deleted = await User.find({ role: 'DELETED' }).select('_id').lean();
        opponents.push(...deleted.map(player => String(player._id)));
      }
      sides = [
        { white: user.id, black: { $in: opponents } },
        { black: user.id, white: { $in: opponents } },
      ];
    }
    const filter = { $or: sides, status: { $in: completed } };
    if (query.category) filter['timeControl.category'] = query.category;
    if (query.mode) filter.mode = query.mode;
    if (req.auth?.user.id !== user.id) filter.$and = [{ ...publicGameFilter }];
    const page = await paginate(Game, filter, query, gameOrder(query.sort), summaryFields);
    const players = await playerViews(page.items);
    ok(res, { ...page, items: page.items.map(game => summary(game, players)) });
  });
  routes.get('/leaderboard', rateLimits.guest, async (req, res) => {
    const query = pageInput.extend({ category: category.default('blitz') }).parse(req.query);
    const load = async () => {
      const filter = { role: 'PLAYER', isBanned: false };
      if (query.search) filter.usernameKey = { $regex: escapeRegex(query.search.toLowerCase()) };
      const ratingField = `ratings.${query.category}`;
      const page = await paginate(User, filter, query, { [ratingField]: -1, usernameKey: 1, _id: 1 }, `username ${ratingField}`);
      return {
        ...page, category: query.category,
        items: page.items.map((user, index) => ({
          id: String(user._id), username: user.username, rating: user.ratings?.[query.category],
          rank: (query.page - 1) * query.limit + index + 1,
        })),
      };
    };
    const variant = query.page === 1 && !query.search && [10, 20].includes(query.limit)
      ? `${query.category}:${query.limit}` : undefined;
    const { data, status } = await publicCache.read('leaderboard', variant, 30, load);
    publicCache.recordOutcome('leaderboard', status);
    res.set('X-Arena-Cache', status);
    ok(res, data);
  });

  routes.get('/games/:id/analysis', auth.required, async (req, res) => {
    const result = await analysis.request(await readableGame(req), false);
    ok(res, result, ['QUEUED', 'RUNNING'].includes(result.status) ? 202 : 200);
  });
  routes.post('/games/:id/analysis', auth.accountQuota('review'), async (req, res) => {
    if (req.auth.user.role === 'DEMO_ADMIN') throw forbidden();
    const result = await analysis.request(await readableGame(req), true);
    ok(res, result, ['QUEUED', 'RUNNING'].includes(result.status) ? 202 : 200);
  });
  routes.post('/coach/explain', auth.accountQuota('coach'), async (req, res) => {
    if (req.auth.user.role === 'DEMO_ADMIN') throw forbidden();
    const { gameId, ply } = z.object({ gameId: objectId, ply: z.number().int().min(1) }).parse(req.body);
    const game = await readableGame(req, gameId);
    if (!config.AI_API_KEY || res.locals.rateLimitFallback || coachCalls >= 2) {
      return ok(res, await explainMove(game, ply, config, { allowProvider: false }));
    }
    coachCalls++;
    try {
      ok(res, await explainMove(game, ply, config));
    } finally {
      coachCalls--;
    }
  });
  routes.get('/games/:id/summary', auth.required, async (req, res) =>
    ok(res, await reviewSummary(await readableGame(req))));
  routes.get('/puzzles', auth.player, async (req, res) => ok(res, { items: await personalPuzzles(req.auth.user.id) }));
  routes.post('/puzzles/:id/:ply/attempt', auth.player, async (req, res) => {
    const game = await games.load(objectId.parse(req.params.id));
    const ply = z.coerce.number().int().min(1).parse(req.params.ply);
    const { uci } = moveInput.pick({ uci: true }).parse(req.body);
    ok(res, await solvePuzzle(game, req.auth.user.id, ply, uci));
  });

  routes.post('/reports', auth.player, async (req, res) => {
    const input = z.object({
      reportedId: objectId, gameId: objectId, reason: z.string().trim().min(3).max(1000),
    }).parse(req.body);
    const reporterId = req.auth.user.id;
    const game = await games.load(input.gameId);
    if (!sideOf(game, reporterId) || !sideOf(game, input.reportedId) || reporterId === input.reportedId) throw forbidden();
    const report = await Report.create({ ...input, reporterId });
    ok(res, { id: report.id, status: report.status }, 201);
  });

  routes.use('/admin', moderationRoutes(auth, games, realtime, publicCache));
  return routes;
}
