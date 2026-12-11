import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import { z } from 'zod';
import { Login, User } from './db.js';
import { demoAccounts, reservedDemoIdentity } from './demo-admin.js';
import { addAccountRoutes } from './player-account.js';
import { ArenaError, ok } from './http.js';

export const usernameInput = z.string().trim().regex(/^[A-Za-z0-9_]{3,24}$/);
const email = z.email().trim().toLowerCase();
const password = z.string().min(8).refine(value => Buffer.byteLength(value) <= 72, 'Use at most 72 UTF-8 bytes.');
const register = z.object({ username: usernameInput, email, password });
const login = z.object({
  email,
  password: z.string().min(1).max(72),
  role: z.enum(['PLAYER', 'ADMIN']).optional(),
});
const demoLogin = z.object({ account: usernameInput });
const refresh = z.object({ refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const accessLifetime = 7200;
const sessionLifetime = 14 * 24 * 60 * 60 * 1000;
const newRefreshToken = () => randomBytes(32).toString('base64url');
const hashToken = token => createHash('sha256').update(token).digest('hex');
const dummyHash = await bcrypt.hash(randomUUID(), 12);
const unauthorized = () => new ArenaError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
const invalidCredentials = () => new ArenaError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
export const forbidden = () => new ArenaError(403, 'FORBIDDEN', 'You do not have permission for this action.');
export const banned = () => new ArenaError(403, 'ACCOUNT_BANNED', 'This account has been banned.');

export function account(user, includeRole = false) {
  const view = { id: user.id ?? String(user._id), username: user.username, ratings: user.ratings, stats: user.stats };
  if (includeRole) Object.assign(view, { role: user.role, isDemo: Boolean(user.isDemo) });
  return view;
}

export function createAuth(config, revokeSockets, publicCache, disconnectUser, rateLimits) {
  async function identify(token) {
    if (typeof token !== 'string' || !token || token.length > 4096) throw unauthorized();
    let claims;
    try {
      claims = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'], issuer: 'chess-arena' });
    } catch {
      throw unauthorized();
    }
    const [session, user] = await Promise.all([
      Login.findOne({
        _id: claims.sid ?? claims.jti, userId: claims.sub, expiresAt: { $gt: new Date() },
        accessId: claims.sid ? claims.jti : { $exists: false },
      }).lean(),
      User.findById(claims.sub),
    ]);
    if (!user || user.role === 'DELETED') throw unauthorized();
    if (user.isBanned) throw banned();
    if (!session || (session.sessionVersion ?? 0) !== user.sessionVersion) throw unauthorized();
    return { user, sessionId: session._id, token };
  }

  function accountQuota(...policies) {
    return async (req, res, next) => {
      const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
      req.auth = await identify(token);
      const id = req.auth.user.id;
      await rateLimits.enforce(res, ['account', id], ...policies.map(policy => [policy, id]));
      next();
    };
  }
  const required = accountQuota();

  function optional(req, res, next) {
    return req.headers.authorization === undefined ? rateLimits.guest(req, res, next) : required(req, res, next);
  }

  function restrict(role) {
    return [required, (req, res, next) => {
      if (req.auth.user.role !== role) throw forbidden();
      next();
    }];
  }

  function tokens(user, session, refreshToken) {
    const secondsLeft = Math.max(1, Math.floor((+session.expiresAt - Date.now()) / 1000));
    const expiresIn = Math.min(accessLifetime, secondsLeft);
    const accessToken = jwt.sign({ sid: session.id }, config.JWT_SECRET, {
      algorithm: 'HS256', subject: user.id, jwtid: session.accessId, issuer: 'chess-arena', expiresIn,
    });
    return { accessToken, expiresIn, refreshToken, refreshExpiresAt: session.expiresAt, user: account(user, true) };
  }

  async function issue(user) {
    const refreshToken = newRefreshToken();
    const session = await Login.create({
      _id: randomUUID(), userId: user.id, accessId: randomUUID(),
      sessionVersion: user.sessionVersion,
      refreshHash: hashToken(refreshToken), expiresAt: new Date(Date.now() + sessionLifetime),
    });
    return tokens(user, session, refreshToken);
  }

  const routes = Router();
  routes.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  const authLimit = rateLimits.byIp('auth');
  const signUp = async (req, res) => {
    const input = register.parse(req.body);
    if (reservedDemoIdentity(input.username.toLowerCase(), input.email)) {
      throw new ArenaError(409, 'CONFLICT', 'That username or email is reserved.');
    }
    const user = await User.create({
      username: input.username, usernameKey: input.username.toLowerCase(),
      email: input.email, passwordHash: await bcrypt.hash(input.password, 12),
    });
    publicCache.invalidate('leaderboard');
    ok(res, await issue(user), 201);
  };
  routes.post(['/register', '/signup'], authLimit, signUp);
  routes.post('/login', authLimit, async (req, res) => {
    const input = login.parse(req.body);
    await rateLimits.login(req, res, input.email);
    const user = await User.findOne({ email: input.email }).select('+passwordHash');
    if (!(await bcrypt.compare(input.password, user?.passwordHash ?? dummyHash)) || !user) {
      throw invalidCredentials();
    }
    const demo = demoAccounts.get(user.usernameKey);
    if (demo?.email === input.email && demo.role === user.role &&
      (!user.isDemo || config.DEMO_PASSWORD !== input.password)) throw invalidCredentials();
    const portalRole = user.role === 'DEMO_ADMIN' ? 'ADMIN' : user.role;
    if (input.role && input.role !== portalRole) {
      const portal = input.role === 'ADMIN' ? 'player' : 'admin';
      throw new ArenaError(403, 'WRONG_SIGN_IN', `Use the ${portal} sign-in for this account.`);
    }
    if (user.isBanned) throw banned();
    ok(res, await issue(user));
  });
  routes.post('/demo', authLimit, async (req, res) => {
    const { account: key } = demoLogin.parse(req.body);
    const identity = demoAccounts.get(key);
    const unavailable = () => new ArenaError(404, 'DEMO_UNAVAILABLE', 'This demo account is unavailable.');
    if (!config.DEMO_PASSWORD || !identity) throw unavailable();
    const user = await User.findOne({ ...identity, isDemo: true }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(config.DEMO_PASSWORD, user.passwordHash))) throw unavailable();
    if (user.isBanned) throw banned();
    ok(res, await issue(user));
  });
  routes.post('/refresh', authLimit, async (req, res) => {
    const { refreshToken } = refresh.parse(req.body);
    const nextToken = newRefreshToken();
    const session = await Login.findOneAndUpdate({
      refreshHash: hashToken(refreshToken), expiresAt: { $gt: new Date() },
    }, {
      $set: { accessId: randomUUID(), refreshHash: hashToken(nextToken) },
    }, { returnDocument: 'after' });
    if (!session) throw unauthorized();
    const user = await User.findById(session.userId);
    if (!user || user.role === 'DELETED' || (session.sessionVersion ?? 0) !== user.sessionVersion) throw unauthorized();
    if (user.isBanned) throw banned();
    revokeSockets(session.id);
    ok(res, tokens(user, session, nextToken));
  });
  routes.get('/me', required, (req, res) => ok(res, account(req.auth.user, true)));
  routes.post('/logout', required, async (req, res) => {
    await Login.deleteOne({ _id: req.auth.sessionId });
    revokeSockets(req.auth.sessionId);
    ok(res, { signedOut: true });
  });
  const player = restrict('PLAYER');
  addAccountRoutes(routes, { config, required, player, disconnectUser, publicCache, email, password, hashToken, rateLimits });
  return { routes, identify, required, optional, player, accountQuota, admin: restrict('ADMIN') };
}
