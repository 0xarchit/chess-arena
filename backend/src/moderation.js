import mongoose from 'mongoose';
import { Router } from 'express';
import { z } from 'zod';
import { account } from './auth.js';
import { Challenge, Game, Login, ModerationAudit, Report, User } from './db.js';
import { snapshot } from './games.js';
import { ArenaError, escapeRegex, notFound, objectId, ok, pageInput, paginate } from './http.js';

const reason = z.string().trim().min(3).max(1000);
const reportStatus = z.enum(['OPEN', 'DISMISSED', 'UPHELD']);

async function audit(actorId, targetType, targetId, action, detail, session) {
  await ModerationAudit.create([{ actorId, targetType, targetId, action, reason: detail, at: new Date() }], { session });
}

export function moderationRoutes(auth, games, realtime, publicCache) {
  const routes = Router();
  routes.use(auth.admin);
  routes.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  routes.get('/stats', async (_req, res) => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const [liveGames, gamesToday, users, openReports] = await Promise.all([
      Game.countDocuments({ status: { $in: ['WAITING', 'ACTIVE'] }, mode: { $ne: 'AI' }, deadlineAt: { $gt: new Date() } }),
      Game.countDocuments({ createdAt: { $gte: today } }), User.countDocuments(), Report.countDocuments({ status: 'OPEN' }),
    ]);
    ok(res, { onlineUsers: realtime.online(), liveGames, gamesToday, users, openReports });
  });
  routes.get('/users', async (req, res) => {
    const query = pageInput.extend({ state: z.enum(['flagged', 'banned']).optional() }).parse(req.query);
    const filter = {};
    if (query.search) filter.usernameKey = { $regex: escapeRegex(query.search.toLowerCase()) };
    if (query.state) filter[query.state === 'banned' ? 'isBanned' : 'flagged'] = true;
    const order = query.sort === 'createdAt' ? 1 : -1;
    ok(res, await paginate(User, filter, query, { createdAt: order, _id: order },
      'username role ratings stats isBanned flagged createdAt'));
  });
  routes.get('/reports', async (req, res) => {
    const query = pageInput.extend({ status: reportStatus.optional() }).parse(req.query);
    const order = query.sort === 'createdAt' ? 1 : -1;
    const page = await paginate(Report, query.status ? { status: query.status } : {}, query, { createdAt: order, _id: order });
    const ids = [...new Set(page.items.flatMap(item => [item.reporterId, item.reportedId, item.reviewedBy]).filter(Boolean))];
    const users = await User.find({ _id: { $in: ids } }).select('username').lean();
    const names = new Map(users.map(user => [String(user._id), user.username]));
    ok(res, { ...page, items: page.items.map(item => ({
      ...item,
      reporterName: names.get(item.reporterId), reportedName: names.get(item.reportedId),
      reviewerName: names.get(item.reviewedBy),
    })) });
  });
  routes.patch('/reports/:id', async (req, res) => {
    const id = objectId.parse(req.params.id);
    const input = z.object({ status: z.enum(['DISMISSED', 'UPHELD']), reason }).parse(req.body);
    const actorId = req.auth.user.id;
    const report = await mongoose.connection.transaction(async session => {
      const updated = await Report.findOneAndUpdate({ _id: id, status: 'OPEN' }, {
        status: input.status, reviewedBy: actorId, reviewedAt: new Date(), decisionReason: input.reason,
      }, { session, returnDocument: 'after' });
      if (!updated) {
        if (!(await Report.exists({ _id: id }).session(session))) throw notFound('Report not found.');
        throw new ArenaError(409, 'REPORT_RESOLVED', 'This report already has a decision.');
      }
      await audit(actorId, 'REPORT', id, input.status, input.reason, session);
      return updated;
    });
    ok(res, report);
  });
  routes.patch('/users/:id', async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { reason: detail, ...changes } = z.object({
      isBanned: z.boolean().optional(), flagged: z.boolean().optional(), reason,
    }).refine(value => value.isBanned !== undefined || value.flagged !== undefined, 'Provide a moderation action.').parse(req.body);
    const actorId = req.auth.user.id;
    const user = await mongoose.connection.transaction(async session => {
      const target = await User.findOne({ _id: id, role: 'PLAYER' }).session(session);
      if (!target) throw notFound('Player not found.');
      const updated = Object.entries(changes).filter(([field, value]) => target[field] !== value);
      if (!updated.length) return target;
      target.set(changes);
      await target.save({ session });
      if (changes.isBanned) {
        await Login.deleteMany({ userId: id }, { session });
        await Challenge.deleteMany({ from: id, gameId: null }, { session });
      }
      for (const [field, value] of updated) {
        const action = field === 'flagged' ? (value ? 'FLAG' : 'CLEAR_FLAG') : (value ? 'BAN' : 'UNBAN');
        await audit(actorId, 'USER', id, action, detail, session);
      }
      return target;
    });
    if (changes.isBanned !== undefined) publicCache.invalidate('leaderboard');
    if (changes.isBanned) realtime.disconnectUser(id);
    ok(res, { ...account(user, true), isBanned: user.isBanned, flagged: user.flagged });
  });
  routes.patch('/games/:id/void', async (req, res) => {
    const id = objectId.parse(req.params.id);
    const detail = reason.parse(req.body?.reason);
    const game = await games.voidGame(id, session => audit(req.auth.user.id, 'GAME', id, 'VOID', detail, session));
    ok(res, await snapshot(game));
  });
  return routes;
}
