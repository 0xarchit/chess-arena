import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { Login, User } from './db.js';
import { ArenaError, ok } from './http.js';

export const usernameInput = z.string().trim().regex(/^[A-Za-z0-9_]{3,24}$/);
const email = z.email().trim().toLowerCase();
const password = z.string().min(8).refine(value => Buffer.byteLength(value) <= 72, 'Use at most 72 UTF-8 bytes.');
const register = z.object({ username: usernameInput, email, password });
const login = z.object({ email, password: z.string().min(1).max(72) });
const dummyHash = await bcrypt.hash(randomUUID(), 12);
const unauthorized = () => new ArenaError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
export const forbidden = () => new ArenaError(403, 'FORBIDDEN', 'You do not have permission for this action.');
export const banned = () => new ArenaError(403, 'ACCOUNT_BANNED', 'This account has been banned.');

export function account(user, includeRole = false) {
  const view = { id: user.id ?? String(user._id), username: user.username, ratings: user.ratings, stats: user.stats };
  if (includeRole) view.role = user.role;
  return view;
}

export function createAuth(config, revokeSockets) {
  async function identify(token) {
    if (typeof token !== 'string' || !token || token.length > 4096) throw unauthorized();
    let claims;
    try {
      claims = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'], issuer: 'chess-arena' });
    } catch {
      throw unauthorized();
    }
    const session = await Login.findOne({
      _id: claims.jti, userId: claims.sub, expiresAt: { $gt: new Date() },
    }).lean();
    if (!session) throw unauthorized();
    const user = await User.findById(session.userId);
    if (!user) throw unauthorized();
    if (user.isBanned) throw banned();
    return { user, sessionId: session._id, token };
  }

  async function required(req, res, next) {
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    req.auth = await identify(token);
    next();
  }

  function restrict(role) {
    return [required, (req, res, next) => {
      if (req.auth.user.role !== role) throw forbidden();
      next();
    }];
  }

  async function issue(user) {
    const sessionId = randomUUID();
    const expiresIn = 7200;
    const accessToken = jwt.sign({}, config.JWT_SECRET, {
      algorithm: 'HS256', subject: user.id, jwtid: sessionId, issuer: 'chess-arena', expiresIn,
    });
    await Login.create({ _id: sessionId, userId: user.id, expiresAt: new Date(Date.now() + expiresIn * 1000) });
    return { accessToken, expiresIn, user: account(user, true) };
  }

  const routes = Router();
  routes.use(rateLimit({
    windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (req, res, next) => next(new ArenaError(429, 'RATE_LIMITED', 'Too many auth requests. Try again later.')),
  }));
  const signUp = async (req, res) => {
    const input = register.parse(req.body);
    const user = await User.create({
      username: input.username, usernameKey: input.username.toLowerCase(),
      email: input.email, passwordHash: await bcrypt.hash(input.password, 12),
    });
    ok(res, await issue(user), 201);
  };
  routes.post(['/register', '/signup'], signUp);
  routes.post('/login', async (req, res) => {
    const input = login.parse(req.body);
    const user = await User.findOne({ email: input.email }).select('+passwordHash');
    if (!(await bcrypt.compare(input.password, user?.passwordHash ?? dummyHash)) || !user) {
      throw new ArenaError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    if (user.isBanned) throw banned();
    ok(res, await issue(user));
  });
  routes.get('/me', required, (req, res) => ok(res, account(req.auth.user, true)));
  routes.post('/logout', required, async (req, res) => {
    await Login.deleteOne({ _id: req.auth.sessionId });
    revokeSockets(req.auth.sessionId);
    ok(res, { signedOut: true });
  });
  return { routes, identify, required, player: restrict('PLAYER'), admin: restrict('ADMIN') };
}
