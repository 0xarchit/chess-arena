import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Challenge, Chat, Friendship, Game, Login, Rating, Report, User } from './db.js';
import { ArenaError, ok } from './http.js';

const codeInput = z.string().trim().regex(/^[A-Za-z0-9_-]{32}$/);
const currentPassword = z.string().min(1).max(72).refine(value => Buffer.byteLength(value) <= 72);
const newCode = () => randomBytes(24).toString('base64url');
const ownPlayer = { role: 'PLAYER', isDemo: { $ne: true }, isBanned: false };

function versionFilter(version) {
  return version === 0 ? { $in: [0, null] } : version;
}

function accountChanged() {
  return new ArenaError(409, 'ACCOUNT_CHANGED', 'Your account changed. Sign in and try again.');
}

async function revoke(user, filter, update, cleanup) {
  await mongoose.connection.transaction(async session => {
    const updated = await User.updateOne({ _id: user.id, sessionVersion: versionFilter(user.sessionVersion), ...filter },
      { ...update, $inc: { sessionVersion: 1 } }, { session });
    if (!updated.modifiedCount) throw accountChanged();
    await Login.deleteMany({
      userId: user.id, $or: [{ sessionVersion: { $lte: user.sessionVersion } }, { sessionVersion: null }],
    }, { session });
    await cleanup?.(session);
  });
}

async function sendReset(config, target, code) {
  const recoveryUrl = new URL('/recover', config.origins[0]);
  const response = await fetch('https://smtp.maileroo.com/api/v2/emails', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: { 'X-Api-Key': config.MAILEROO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: { address: config.MAILEROO_SENDER, display_name: 'Chess Arena' },
      to: { address: target },
      subject: 'Reset your Chess Arena password',
      plain: `Enter this code at ${recoveryUrl}: ${code}\n\nIt expires in 30 minutes and works once. If you did not request this, you can ignore this message.`,
      tracking: false,
    }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Maileroo returned HTTP ${response.status}.`);
  }
  if ((await response.json())?.success === false) throw new Error('Maileroo rejected the recovery email.');
}

async function* exportAccount(user) {
  const id = user.id;
  const account = await User.findById(id).select('username +email ratings stats createdAt').lean();
  yield `{"account":${JSON.stringify(account)}`;
  const sources = {
    games: Game.find({ $or: [{ white: id }, { black: id }] }).select('-disconnectedAt -chatMutedBy'),
    ratingHistory: Rating.find({ userId: id }),
    authoredChat: Chat.find({ userId: id }),
    friendships: Friendship.find({ $or: [{ first: id }, { second: id }] }),
    submittedReports: Report.find({ reporterId: id }).select('reportedId gameId reason status createdAt'),
  };
  for (const [name, query] of Object.entries(sources)) {
    yield `,"${name}":[`;
    let separator = '';
    for await (const record of query.lean().cursor()) {
      yield separator + JSON.stringify(record);
      separator = ',';
    }
    yield ']';
  }
  yield '}';
}

export function addAccountRoutes(routes, { config, required, player, disconnectUser, publicCache, email, password, hashToken }) {
  const emailEnabled = Boolean(config.MAILEROO_API_KEY && config.MAILEROO_SENDER);
  const recoveryLimit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, _res, next) => next(new ArenaError(429, 'RATE_LIMITED', 'Try account recovery again later.')),
  });
  async function verifyPlayer(req) {
    const { password } = z.object({ password: currentPassword }).parse(req.body);
    const actor = req.auth.user;
    const user = await User.findOne({ _id: actor.id, ...ownPlayer, sessionVersion: versionFilter(actor.sessionVersion) })
      .select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new ArenaError(403, 'PASSWORD_REQUIRED', 'Enter your current password to continue.');
    }
    return user;
  }

  routes.post('/logout-all', required, async (req, res) => {
    const user = req.auth.user;
    if (user.isDemo) throw new ArenaError(403, 'FORBIDDEN', 'Shared demo accounts use individual sign-out.');
    await revoke(user, {}, {});
    disconnectUser(user.id);
    ok(res, { signedOut: true });
  });

  routes.post('/recovery/code', player, async (req, res) => {
    const user = await verifyPlayer(req);
    const code = newCode();
    const result = await User.updateOne({
      _id: user.id, ...ownPlayer, sessionVersion: versionFilter(user.sessionVersion), passwordHash: user.passwordHash,
    }, { $set: { recoveryHash: hashToken(code) } });
    if (!result.matchedCount) throw accountChanged();
    ok(res, { code });
  });

  routes.get('/recovery/options', (_req, res) =>
    ok(res, { email: emailEnabled }));
  routes.post('/recovery/email', recoveryLimit, async (req, res) => {
    const { email: address } = z.object({ email }).parse(req.body);
    if (!emailEnabled) {
      throw new ArenaError(503, 'RECOVERY_EMAIL_UNAVAILABLE', 'Use a saved recovery code for this arena.');
    }
    const code = newCode();
    const resetHash = hashToken(code);
    const now = Date.now();
    const user = await User.findOneAndUpdate({
      email: address, ...ownPlayer,
      $or: [{ resetExpiresAt: null }, { resetExpiresAt: { $lte: new Date(now + 25 * 60000) } }],
    }, { $set: { resetHash, resetExpiresAt: new Date(now + 30 * 60000) } }, { returnDocument: 'after' });
    if (user) {
      void sendReset(config, address, code).catch(async error => {
        console.error('Recovery email failed:', error.name, /^Maileroo returned HTTP \d+\.$/.test(error.message) ? error.message : '');
        await User.updateOne({ _id: user.id, resetHash }, { $unset: { resetHash: 1, resetExpiresAt: 1 } }).catch(() => {});
      });
    }
    ok(res, { accepted: true }, 202);
  });

  routes.post('/recovery/reset', recoveryLimit, async (req, res) => {
    const input = z.object({ code: codeInput, password }).parse(req.body);
    const hash = hashToken(input.code);
    const matchesCode = () => ({ $or: [{ recoveryHash: hash }, { resetHash: hash, resetExpiresAt: { $gt: new Date() } }] });
    const user = await User.findOne({ ...ownPlayer, ...matchesCode() });
    if (!user) throw new ArenaError(400, 'INVALID_CODE', 'That recovery code is invalid or expired.');
    const passwordHash = await bcrypt.hash(input.password, 12);
    await revoke(user, { ...ownPlayer, ...matchesCode() }, {
      $set: { passwordHash },
      $unset: { recoveryHash: 1, resetHash: 1, resetExpiresAt: 1 },
    });
    disconnectUser(user.id);
    ok(res, { reset: true });
  });

  routes.get('/account/export', player, async (req, res) => {
    if (req.auth.user.isDemo) throw new ArenaError(403, 'FORBIDDEN', 'Shared demo accounts have no private export.');
    res.attachment('chess-arena-account.json').type('application/json');
    await pipeline(Readable.from(exportAccount(req.auth.user)), res);
  });

  routes.delete('/account', player, async (req, res) => {
    const user = await verifyPlayer(req);
    const id = user.id;
    await revoke(user, ownPlayer, {
      $set: {
        username: 'Deleted player', usernameKey: `~deleted:${id}`, email: `deleted-${id}@deleted.invalid`,
        role: 'DELETED', isBanned: true, flagged: false,
      },
      $unset: { passwordHash: 1, recoveryHash: 1, resetHash: 1, resetExpiresAt: 1 },
    }, async session => {
      await Chat.deleteMany({ userId: id }, { session });
      await Friendship.deleteMany({ $or: [{ first: id }, { second: id }] }, { session });
      await Challenge.deleteMany({ $or: [{ from: id }, { to: id }] }, { session });
      await Report.updateMany({ reporterId: id }, { $set: { reason: 'Submitted by a deleted account.' } }, { session });
    });
    disconnectUser(id);
    publicCache.invalidate('live');
    publicCache.invalidate('leaderboard');
    ok(res, { deleted: true });
  });
}
