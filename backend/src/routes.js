import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { account, forbidden, usernameInput } from './auth.js';
import { pgnOf, sideOf } from './chess.js';
import { Challenge, Game, Login, Rating, Report, User } from './db.js';
import { gameView, playerViews, snapshot } from './games.js';
import { explainMove, personalPuzzles, reviewSummary, solvePuzzle } from './analysis.js';
import { friendRoutes } from './friends.js';
import { ArenaError, category, colour, escapeRegex, moveInput, notFound, objectId, ok, pageInput, paginate, timeControl } from './http.js';

const live = ['WAITING', 'ACTIVE'];
const completed = ['FINISHED', 'VOIDED', 'ABORTED'];
const invitationToken = z.string().regex(/^[\w-]{32}$/);
const aiInput = z.object({ level: z.number().int().min(1).max(8), colour, timeControl });
const challengeInput = z.object({ timeControl, colour, rated: z.boolean().default(false), to: usernameInput.optional() });
const liveFields = 'white black mode status rated timeControl result endReason ratingDelta createdAt endedAt fen turn clocks moves.uci';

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
  const view = gameView(game, players, viewerId);
  const { id, white, black, mode, status, rated, timeControl, result, reason, createdAt, endedAt, ratingDelta } = view;
  const listing = { id, white, black, mode, status, rated, timeControl, result, reason, createdAt, endedAt, ratingDelta };
  if (viewerId) {
    const { colour, moveNo, deadlineAt, aiLevel } = view;
    Object.assign(listing, { colour, moveNo, deadlineAt, aiLevel });
  }
  return listing;
}

export function arenaRoutes({ auth, games, analysis, challenges, realtime, config }) {
  const routes = Router();
  routes.use('/auth', auth.routes);
  routes.use('/friends', friendRoutes(auth, realtime.notifyUser));
  routes.get('/platform', (req, res) => ok(res, { onlinePlayers: realtime.online() }));

  routes.get('/games/live', async (req, res) => {
    const query = pageInput.parse(req.query);
    const filter = { mode: { $ne: 'AI' }, status: { $in: live }, deadlineAt: { $gt: new Date() } };
    if (query.search) {
      const ids = await matchingPlayerIds(query.search);
      filter.$or = [{ white: { $in: ids } }, { black: { $in: ids } }];
    }
    const page = await paginate(Game, filter, query, gameOrder(query.sort), liveFields);
    const players = await playerViews(page.items);
    const items = page.items.map(game => {
      const gameSummary = summary(game, players);
      const lastUci = game.moves.at(-1)?.uci;
      return {
        ...gameSummary,
        fen: game.fen,
        turn: game.turn,
        moveNo: game.moves.length,
        lastMove: lastUci ? { from: lastUci.slice(0, 2), to: lastUci.slice(2, 4) } : null,
        viewers: realtime.viewers(gameSummary.id),
      };
    });
    ok(res, { ...page, items });
  });
  routes.get('/games/active', auth.player, async (req, res) => {
    const userId = req.auth.user.id;
    const query = pageInput.extend({
      mode: z.enum(['MATCHMAKING', 'CHALLENGE', 'AI']).optional(),
    }).parse(req.query);
    const filter = { $or: [{ white: userId }, { black: userId }], status: { $in: live }, deadlineAt: { $gt: new Date() } };
    if (query.mode) filter.mode = query.mode;
    const page = await paginate(Game, filter, query, gameOrder(query.sort));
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
  routes.get('/games/:id/pgn', async (req, res) => {
    const game = await games.load(objectId.parse(req.params.id));
    const players = await playerViews([game]);
    const { white, black } = gameView(game, players);
    res.attachment(`${game.id}.pgn`).type('application/x-chess-pgn').send(pgnOf(game, white.username, black.username));
  });
  routes.get('/games/:id', async (req, res) => {
    const game = await games.load(objectId.parse(req.params.id));
    ok(res, await snapshot(game));
  });

  routes.post('/challenges', auth.player, async (req, res) =>
    ok(res, await challenges.create(req.auth.user.id, challengeInput.parse(req.body)), 201));
  routes.get('/challenges', auth.player, async (req, res) => {
    const query = pageInput.extend({ direction: z.enum(['INCOMING', 'OUTGOING']).default('INCOMING') }).parse(req.query);
    ok(res, await challenges.list(req.auth.user.id, query));
  });
  routes.get('/challenges/:token', async (req, res) =>
    ok(res, await challenges.inspect(invitationToken.parse(req.params.token))));
  routes.post('/challenges/:token/accept', auth.player, async (req, res) =>
    ok(res, await challenges.accept(invitationToken.parse(req.params.token), req.auth.user.id)));
  routes.post('/challenges/:token/:decision', auth.player, async (req, res) => {
    const token = invitationToken.parse(req.params.token);
    const decision = z.enum(['cancel', 'decline']).parse(req.params.decision);
    ok(res, await challenges.close(token, req.auth.user.id, decision));
  });

  routes.get('/users/:username', async (req, res) => {
    const user = await findUser(req.params.username);
    const ratingHistory = {};
    await Promise.all(['bullet', 'blitz', 'rapid'].map(async key => {
      const entries = await Rating.find({ userId: user.id, category: key }).sort({ at: -1, _id: -1 })
        .limit(200).select('rating at gameId -_id').lean();
      ratingHistory[key] = entries.reverse();
    }));
    ok(res, { ...account(user), ratingHistory });
  });
  routes.get('/users/:username/games', async (req, res) => {
    const user = await findUser(req.params.username);
    const query = pageInput.extend({
      category: category.optional(), mode: z.enum(['MATCHMAKING', 'CHALLENGE', 'AI']).optional(),
    }).parse(req.query);
    const participant = [{ white: user.id }, { black: user.id }];
    let sides = participant;
    if (query.search) {
      const opponents = await matchingPlayerIds(query.search);
      if ('stockfish'.includes(query.search.toLowerCase())) opponents.push('AI');
      sides = [
        { white: user.id, black: { $in: opponents } },
        { black: user.id, white: { $in: opponents } },
      ];
    }
    const filter = { $or: sides, status: { $in: completed } };
    if (query.category) filter['timeControl.category'] = query.category;
    if (query.mode) filter.mode = query.mode;
    const page = await paginate(Game, filter, query, gameOrder(query.sort));
    const players = await playerViews(page.items);
    ok(res, { ...page, items: page.items.map(game => summary(game, players)) });
  });
  routes.get('/leaderboard', async (req, res) => {
    const query = pageInput.extend({ category: category.default('blitz') }).parse(req.query);
    const filter = { role: 'PLAYER', isBanned: false };
    if (query.search) filter.usernameKey = { $regex: escapeRegex(query.search.toLowerCase()) };
    const page = await paginate(User, filter, query, { [`ratings.${query.category}`]: -1, usernameKey: 1, _id: 1 }, 'username ratings');
    ok(res, {
      ...page, category: query.category,
      items: page.items.map((user, index) => ({
        id: String(user._id), username: user.username, rating: user.ratings[query.category],
        rank: (query.page - 1) * query.limit + index + 1,
      })),
    });
  });

  const analysisLimit = rateLimit({
    windowMs: 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (req, res, next) => next(new ArenaError(429, 'RATE_LIMITED', 'Try again in a minute.')),
  });
  routes.get('/games/:id/analysis', auth.required, async (req, res) => {
    const result = await analysis.request(await games.load(objectId.parse(req.params.id)), false);
    ok(res, result, ['QUEUED', 'RUNNING'].includes(result.status) ? 202 : 200);
  });
  routes.post('/games/:id/analysis', auth.required, analysisLimit, async (req, res) => {
    const result = await analysis.request(await games.load(objectId.parse(req.params.id)), true);
    ok(res, result, result.status === 'READY' ? 200 : 202);
  });
  routes.post('/coach/explain', auth.required, analysisLimit, async (req, res) => {
    const { gameId, ply } = z.object({ gameId: objectId, ply: z.number().int().min(1) }).parse(req.body);
    ok(res, await explainMove(await games.load(gameId), ply, config));
  });
  routes.get('/games/:id/summary', auth.required, async (req, res) =>
    ok(res, await reviewSummary(await games.load(objectId.parse(req.params.id)))));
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

  routes.use('/admin', auth.admin);
  routes.get('/admin/stats', async (req, res) => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const [liveGames, gamesToday, users, openReports] = await Promise.all([
      Game.countDocuments({ status: { $in: live }, mode: { $ne: 'AI' } }),
      Game.countDocuments({ createdAt: { $gte: today } }), User.countDocuments(), Report.countDocuments({ status: 'OPEN' }),
    ]);
    ok(res, { onlineUsers: realtime.online(), liveGames, gamesToday, users, openReports });
  });
  routes.get('/admin/users', async (req, res) => {
    const query = pageInput.parse(req.query);
    const filter = query.search ? { usernameKey: { $regex: escapeRegex(query.search.toLowerCase()) } } : {};
    ok(res, await paginate(User, filter, query, { createdAt: query.sort === 'createdAt' ? 1 : -1, _id: -1 },
      'username role ratings stats isBanned flagged createdAt'));
  });
  routes.get('/admin/reports', async (req, res) => {
    const query = pageInput.extend({ status: z.enum(['OPEN', 'DISMISSED', 'UPHELD']).optional() }).parse(req.query);
    const filter = query.status ? { status: query.status } : {};
    ok(res, await paginate(Report, filter, query, { createdAt: query.sort === 'createdAt' ? 1 : -1, _id: -1 }));
  });
  routes.patch('/admin/reports/:id', async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { status } = z.object({ status: z.enum(['DISMISSED', 'UPHELD']) }).parse(req.body);
    const report = await Report.findByIdAndUpdate(id, { status, reviewedBy: req.auth.user.id }, { returnDocument: 'after' });
    if (!report) throw notFound('Report not found.');
    ok(res, report);
  });
  routes.patch('/admin/users/:id', async (req, res) => {
    const id = objectId.parse(req.params.id);
    const input = z.object({ isBanned: z.boolean().optional(), flagged: z.boolean().optional() })
      .refine(value => Object.keys(value).length > 0, 'Provide a moderation action.').parse(req.body);
    const user = await User.findOneAndUpdate({ _id: id, role: 'PLAYER' }, input, { returnDocument: 'after' });
    if (!user) throw notFound('Player not found.');
    if (input.isBanned) {
      realtime.disconnectUser(id);
      await Promise.all([Login.deleteMany({ userId: id }), Challenge.deleteMany({ from: id, gameId: null })]);
    }
    ok(res, { ...account(user, true), isBanned: user.isBanned, flagged: user.flagged });
  });
  routes.patch('/admin/games/:id/void', async (req, res) => {
    const game = await games.voidGame(objectId.parse(req.params.id));
    ok(res, await snapshot(game));
  });
  return routes;
}
