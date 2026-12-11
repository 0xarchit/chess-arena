import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { Challenge, User } from './db.js';
import { ArenaError, notFound, paginate } from './http.js';
import { conflict } from './games.js';

export const ratingBand = waitedMs => 100 + 50 * Math.floor(Math.max(0, waitedMs) / 10000);

export function createQueue(games, notify, observe = () => {}) {
  const waiting = new Map();
  let pending = Promise.resolve();
  function run(job) {
    pending = pending.catch(() => {}).then(job);
    return pending;
  }

  // Count distinct queued players for the selected format. Spectators, idle
  // players and extra tabs belonging to the same account cannot be opponents.
  const poolKey = entry => `${entry.timeControl}/${entry.rated}`;
  function reportWaiting(joiningSocket) {
    const sizes = new Map();
    for (const entry of waiting.values()) {
      const key = poolKey(entry);
      sizes.set(key, (sizes.get(key) ?? 0) + 1);
    }
    for (const entry of waiting.values()) {
      const otherPlayers = sizes.get(poolKey(entry)) - 1;
      const changed = entry.otherPlayers !== otherPlayers;
      entry.otherPlayers = otherPlayers;
      for (const id of entry.sockets) {
        if (changed || id === joiningSocket) notify(id, 'queue:state', {
          queued: true, since: entry.since, rated: entry.rated, timeControl: entry.timeControl, otherPlayers,
        });
      }
    }
  }

  async function match(joiningSocket) {
    const now = Date.now();
    const pool = [...waiting.values()];
    const formats = Map.groupBy(pool, poolKey);
    let comparisons = 0;
    for (const first of pool) {
      if (!waiting.has(first.userId)) continue;
      const band = ratingBand(now - first.since);
      const second = formats.get(poolKey(first)).find(candidate => {
        if (candidate === first || !waiting.has(candidate.userId)) return false;
        comparisons++;
        return !first.rated || Math.abs(first.rating - candidate.rating) <=
          Math.max(band, ratingBand(now - candidate.since));
      });
      if (!second) {
        if (now - first.since >= 60000 && !first.suggested) {
          first.suggested = true;
          for (const id of first.sockets) notify(id, 'queue:suggestion', { kind: 'PLAY_AI' });
        }
        continue;
      }
      const game = await games.create({
        first: first.userId, second: second.userId, label: first.timeControl, rated: first.rated, mode: 'MATCHMAKING',
      });
      waiting.delete(first.userId);
      waiting.delete(second.userId);
      observe('match_wait', now - first.since);
      observe('match_wait', now - second.since);
      const firstWhite = game.white === first.userId;
      for (const id of first.sockets) notify(id, 'match:found', {
        gameId: game.id, colour: firstWhite ? 'w' : 'b', opponent: { username: second.username, rating: second.rating },
      });
      for (const id of second.sockets) notify(id, 'match:found', {
        gameId: game.id, colour: firstWhite ? 'b' : 'w', opponent: { username: first.username, rating: first.rating },
      });
    }
    if (joiningSocket || pool.length !== waiting.size) reportWaiting(joiningSocket);
    observe('match_queue_size', waiting.size);
    observe('match_candidate_checks', comparisons);
  }
  return {
    join: (entry, socketId) => run(async () => {
      const current = waiting.get(entry.userId);
      if (current && current.timeControl === entry.timeControl && current.rated === entry.rated) {
        current.sockets.add(socketId);
      } else {
        for (const id of current?.sockets ?? []) {
          if (id !== socketId) notify(id, 'queue:state', { queued: false });
        }
        waiting.set(entry.userId, { ...entry, since: Date.now(), sockets: new Set([socketId]) });
      }
      try {
        await match(socketId);
      } catch (error) {
        const queued = waiting.get(entry.userId);
        if (queued) {
          queued.sockets.delete(socketId);
          if (!queued.sockets.size) waiting.delete(entry.userId);
        }
        reportWaiting();
        throw error;
      }
      return { queued: waiting.has(entry.userId) };
    }),
    leave: (userId, socketId, disconnecting = false) => run(() => {
      const entry = waiting.get(userId);
      if (!entry?.sockets.has(socketId)) return { queued: false, left: false };
      if (disconnecting) {
        entry.sockets.delete(socketId);
        if (!entry.sockets.size) waiting.delete(userId);
      } else {
        waiting.delete(userId);
        for (const id of entry.sockets) notify(id, 'queue:state', { queued: false });
      }
      if (!waiting.has(userId)) reportWaiting();
      return { queued: false, left: true };
    }),
    tick: () => run(match),
    size: () => waiting.size,
  };
}

export function createChallenges(games, notify) {
  async function create(userId, input) {
    let target;
    if (input.to) {
      target = await User.findOne({ usernameKey: input.to.toLowerCase(), role: 'PLAYER', isBanned: false });
      if (!target) throw notFound('Player not found.');
      if (target.id === userId) throw conflict('Choose another player.');
    }
    const challenge = await Challenge.create({
      from: userId, to: target?.id, token: randomBytes(24).toString('base64url'),
      timeControl: input.timeControl, rated: input.rated, colour: input.colour,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });
    const invitation = view(challenge);
    if (target) notify(target.id, 'challenge:received', invitation);
    return invitation;
  }

  function view(challenge) {
    const { token, timeControl, rated, colour, expiresAt, gameId } = challenge;
    return { token, timeControl, rated, colour, expiresAt, gameId, invitePath: `/challenge/${token}` };
  }

  async function list(userId, query) {
    const field = query.direction === 'INCOMING' ? 'to' : 'from';
    const filter = { [field]: userId, gameId: null, closedReason: null, expiresAt: { $gt: new Date() } };
    const order = query.sort === 'createdAt' ? 1 : -1;
    const page = await paginate(Challenge, filter, query, { createdAt: order, _id: order });
    const ids = [...new Set(page.items.flatMap(challenge => [challenge.from, challenge.to]).filter(Boolean))];
    const players = await User.find({ _id: { $in: ids } }).select('username').lean();
    const names = new Map(players.map(player => [String(player._id), player.username]));
    const player = id => id ? { id, username: names.get(id) ?? null } : null;
    return {
      ...page,
      items: page.items.map(invitation => ({ ...view(invitation), from: player(invitation.from), to: player(invitation.to) })),
    };
  }

  async function usable(token, session) {
    const challenge = await Challenge.findOne({ token }).session(session ?? null);
    if (!challenge) throw notFound('Challenge not found.');
    if (+challenge.expiresAt <= Date.now()) throw new ArenaError(410, 'CHALLENGE_EXPIRED', 'This invitation expired.');
    if (challenge.closedReason) throw new ArenaError(410, 'CHALLENGE_CLOSED', 'This invitation has been closed.');
    return challenge;
  }

  async function close(token, userId, decision) {
    const cancelling = decision === 'cancel';
    const access = { token, [cancelling ? 'from' : 'to']: userId };
    const closedReason = cancelling ? 'CANCELLED' : 'DECLINED';
    const invitation = await Challenge.findOneAndUpdate(
      { ...access, gameId: null, closedReason: null, expiresAt: { $gt: new Date() } },
      { $set: { closedReason } }, { returnDocument: 'after' },
    );
    if (!invitation) {
      const existing = await Challenge.findOne(access).select('gameId closedReason');
      if (!existing) throw notFound('Challenge not found.');
      if (existing.closedReason === closedReason) return { token, status: closedReason };
      throw conflict('This invitation is no longer pending.');
    }

    const state = { token, status: closedReason };
    notify(invitation.from, 'challenge:closed', state);
    if (invitation.to) notify(invitation.to, 'challenge:closed', state);
    return state;
  }

  async function accept(token, recipient) {
    const { game, inviter, created } = await mongoose.connection.transaction(async session => {
      const challenge = await usable(token, session);
      if (challenge.from === recipient) throw conflict('Send the invitation to another player.');
      if (challenge.to && challenge.to !== recipient) throw new ArenaError(403, 'FORBIDDEN', 'This invitation belongs to another player.');
      if (challenge.gameId) return {
        game: await games.load(challenge.gameId, session), inviter: challenge.from, created: false,
      };
      const from = await User.findOne({ _id: challenge.from, role: 'PLAYER', isBanned: false }).session(session);
      if (!from) throw conflict('The inviting player is unavailable.');
      const game = await games.create({
        first: challenge.from, second: recipient, label: challenge.timeControl,
        rated: challenge.rated, colour: challenge.colour, mode: 'CHALLENGE',
      }, session);
      challenge.to = recipient;
      challenge.gameId = game.id;
      await challenge.save({ session });
      return { game, inviter: challenge.from, created: true };
    });
    if (created) {
      games.trackCreated(game);
      notify(inviter, 'challenge:accepted', { gameId: game.id, colour: game.white === inviter ? 'w' : 'b' });
    }
    return { gameId: game.id, colour: game.white === recipient ? 'w' : 'b' };
  }

  async function inspect(token, userId) {
    const challenge = await usable(token);
    if (challenge.gameId && userId !== challenge.from && userId !== challenge.to) {
      throw new ArenaError(410, 'CHALLENGE_CLOSED', 'This invitation has already been accepted.');
    }
    return view(challenge);
  }

  return { create, list, accept, close, inspect };
}
