import { Server } from 'socket.io';
import { z } from 'zod';
import { ArenaError, errorPayload, moveInput, notFound, objectId, timeControl } from './http.js';
import { Chat } from './db.js';
import { forbidden } from './auth.js';
import { chatHistory, claimDelayMs, gameView, gameVisibility, isPublicGame, participantView, playerViews, snapshot } from './games.js';
import { controls, opposite, playerAt, sideOf } from './chess.js';
import { createQueue } from './matchmaking.js';

const room = id => `game:${id}`;
const participantRoom = id => `participants:${id}`;
const watchingRoom = id => `watchers:${id}`;
const userRoom = id => `user:${id}`;
const sessionRoom = id => `session:${id}`;
const gameInput = z.object({ gameId: objectId });
const queueInput = z.object({ timeControl, rated: z.boolean().default(true) });
const chatInput = gameInput.extend({ text: z.string().trim().min(1).max(300) });
const chatToggle = gameInput.extend({ disabled: z.boolean() });
const chatMute = gameInput.extend({ muted: z.boolean() });
const takebackResponse = gameInput.extend({ offerId: z.uuid() });
const profanity = /\b(?:fuck(?:ing|er)?|shit|bitch(?:es)?|asshole(?:s)?)\b/gi;
const html = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const cleanChat = text => text.replace(profanity, word => '*'.repeat(word.length)).replace(/[&<>"']/g, char => html[char]);

export function createRealtime(server, config, accepting = () => true, observe = () => {}) {
  const pending = new Set();
  const track = task => {
    pending.add(task);
    return task.finally(() => pending.delete(task));
  };
  const io = new Server(server, {
    cors: { origin: config.origins },
    allowRequest: (req, callback) => callback(null, accepting() &&
      (!req.headers.origin || config.origins.includes(req.headers.origin))),
    maxHttpBufferSize: 16 * 1024,
  });
  const notifyUser = (id, event, data) => io.to(userRoom(id)).emit(event, data);
  const disconnectUser = id => io.in(userRoom(id)).disconnectSockets(true);
  const disconnectSession = id => io.in(sessionRoom(id)).disconnectSockets(true);
  const viewers = id => io.sockets.adapter.rooms.get(watchingRoom(id))?.size ?? 0;
  const online = () => [...io.sockets.adapter.rooms.keys()].filter(key => key.startsWith('user:')).length;
  const socketWatches = new WeakMap();

  async function publish({ game, moved, ended, started, offered, declined, voided, rematchRequested, rematch, takeback,
    consentChanged, visibilityChanged }) {
    const output = io.to(room(game.id));
    if (visibilityChanged && !isPublicGame(game) && viewers(game.id)) {
      const spectators = [...io.sockets.adapter.rooms.get(watchingRoom(game.id))];
      await Promise.all(spectators.map(async id => {
        const socket = io.sockets.sockets.get(id);
        if (!socket) return;
        socketWatches.get(socket)?.delete(game.id);
        await socket.leave(watchingRoom(game.id));
        await socket.leave(room(game.id));
        socket.emit('watch:revoked', { gameId: game.id });
      }));
      output.emit('watch:viewers', { gameId: game.id, viewers: 0 });
    }
    if (consentChanged) {
      for (const userId of [game.white, game.black]) {
        notifyUser(userId, 'game:visibility', { gameId: game.id, ...gameVisibility(game, userId) });
      }
    }
    if (started || takeback?.type === 'accept') {
      const peers = await io.in(participantRoom(game.id)).fetchSockets();
      const sides = ['w', 'b'];
      const tabsBySide = Object.fromEntries(sides.map(side => {
        const player = userRoom(playerAt(game, side));
        return [side, peers.filter(peer => peer.rooms.has(player))];
      }));
      const needsChat = sides.some(side => tabsBySide[side].length && !game.chatMutedBy?.[side]);
      const [players, chat] = await Promise.all([playerViews([game]), needsChat ? chatHistory(game.id) : []]);
      const now = Date.now();
      for (const side of sides) {
        const tabs = tabsBySide[side];
        if (!tabs.length) continue;
        const userId = playerAt(game, side);
        const state = participantView(game, players, userId, chat, now);
        state.opponentConnected = tabsBySide[opposite(side)].length > 0;
        for (const tab of tabs) tab.emit('game:state', state);
      }
      if (isPublicGame(game)) {
        io.to(watchingRoom(game.id)).emit('game:state', { ...gameView(game, players, undefined, now), viewers: viewers(game.id) });
      }
    }
    if (moved) {
      const move = game.moves.at(-1);
      output.emit('game:moved', {
        gameId: game.id, ...move.toObject(), turn: game.turn, moveNo: game.moves.length,
        clocks: { w: game.clocks.wMs, b: game.clocks.bMs }, serverTs: +move.at,
        deadlineAt: game.deadlineAt, clockRunning: game.status === 'ACTIVE', drawOffer: game.drawOffer ?? null,
        positionRevision: game.takebacks.length, takebackOffer: null,
      });
    }
    if (ended || voided) output.emit('game:over', {
      gameId: game.id, status: game.status, result: game.result, reason: game.endReason,
      clocks: { w: game.clocks.wMs, b: game.clocks.bMs },
      ratingDelta: game.rated && game.status === 'FINISHED' ? game.ratingDelta : null, serverTs: Date.now(),
    });
    if (offered) io.to(participantRoom(game.id)).emit('game:draw-offer', { gameId: game.id, colour: game.drawOffer });
    if (declined) io.to(participantRoom(game.id)).emit('game:draw-decline', { gameId: game.id });
    if (takeback) io.to(participantRoom(game.id)).emit(`game:takeback-${takeback.type}`, { gameId: game.id, offer: takeback.offer });
    if (rematchRequested) io.to(participantRoom(game.id)).emit('game:rematch', { gameId: game.id, requestedBy: game.rematch });
    if (rematch) {
      for (const side of ['w', 'b']) notifyUser(playerAt(rematch, side), 'match:found', {
        gameId: rematch.id, colour: side, rematchOf: game.id,
      });
    }
  }

  function bind(auth, games) {
    const queue = createQueue(games, (id, event, data) => io.to(id).emit(event, data), observe);
    io.use(async (socket, next) => {
      const token = socket.handshake.auth?.token ?? socket.handshake.auth?.accessToken;
      if (token === undefined) return next();
      try {
        const identity = await auth.identify(token);
        socket.data.identity = identity;
        next();
      } catch (error) {
        const payload = errorPayload(error);
        next(Object.assign(new Error(payload.message), { data: payload }));
      }
    });
    io.on('connection', socket => {
      const identity = socket.data.identity;
      const userId = identity?.user.id;
      if (identity) socket.join([userRoom(userId), sessionRoom(identity.sessionId)]);
      const watches = new Set();
      socketWatches.set(socket, watches);
      const memberships = new Map();
      const rate = new Map();

      function handle(event, schema, fn, { role = 'PLAYER', max = 10 } = {}) {
        socket.on(event, (body, ack) => track((async () => {
          const started = performance.now();
          const respond = typeof ack === 'function' ? ack : () => {};
          try {
            if (!accepting()) throw new ArenaError(503, 'NOT_READY', 'The arena is restarting.');
            const now = Date.now();
            const recent = (rate.get(event) ?? []).filter(at => now - at < 1000);
            if (recent.length >= max) throw new ArenaError(429, 'RATE_LIMITED', 'Slow down and try again.');
            rate.set(event, [...recent, now]);
            const input = schema.parse(body ?? {});
            let user;
            if (role) {
              if (!identity) throw new ArenaError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
              ({ user } = await auth.identify(identity.token));
              if (user.role !== role) throw forbidden();
            }
            respond({ success: true, data: await fn(input, user) });
          } catch (error) {
            const payload = errorPayload(error);
            socket.emit('game:error', { ...payload, event, gameId: body?.gameId });
            respond({ success: false, error: payload });
            if (identity && ['ACCOUNT_BANNED', 'UNAUTHENTICATED'].includes(payload.code)) socket.disconnect(true);
          } finally {
            if (event === 'game:move') observe('move_ack', performance.now() - started);
          }
        })()));
      }

      handle('queue:join', queueInput, ({ timeControl: label, rated }, user) => queue.join({
        userId, username: user.username, rating: user.ratings[controls[label].category], timeControl: label, rated,
      }, socket.id), { max: 3 });
      handle('queue:leave', z.object({}), () => queue.leave(userId, socket.id), { max: 3 });

      function memberPresence(gameId, connected, since = null) {
        socket.to(participantRoom(gameId)).except(userRoom(userId)).emit('opponent:status', {
          gameId, connected, since, claimAt: since ? since + claimDelayMs : null,
        });
      }

      handle('game:join', gameInput, async ({ gameId }) => {
        if (!memberships.has(gameId) && memberships.size >= 20) {
          throw new ArenaError(429, 'ROOM_LIMIT', 'Leave another game room before joining.');
        }
        await games.join(gameId, userId, async current => {
          if (!socket.connected) return;
          const peers = await io.in(participantRoom(gameId)).fetchSockets();
          const alreadyHere = peers.some(peer => peer.rooms.has(userRoom(userId)));
          const state = await snapshot(current, userId);
          if (!socket.connected) return;
          if (watches.delete(gameId)) {
            await socket.leave(watchingRoom(gameId));
            io.to(room(gameId)).emit('watch:viewers', { gameId, viewers: viewers(gameId) });
          }
          const humanMatch = current.mode !== 'AI';
          memberships.set(gameId, current.mode);
          await socket.join(humanMatch ? [room(gameId), participantRoom(gameId)] : room(gameId));
          if (!humanMatch) {
            socket.emit('game:state', state);
            return;
          }
          const side = sideOf(current, userId);
          state.opponentConnected = peers.some(peer => peer.rooms.has(userRoom(playerAt(current, opposite(side)))));
          socket.emit('game:state', state);
          if (!alreadyHere) memberPresence(gameId, true);
        });
        return { gameId };
      }, { max: 3 });

      async function leave(gameId) {
        await socket.leave(room(gameId));
        await socket.leave(watchingRoom(gameId));
        await socket.leave(participantRoom(gameId));
        if (watches.delete(gameId)) io.to(room(gameId)).emit('watch:viewers', { gameId, viewers: viewers(gameId) });
        const mode = memberships.get(gameId);
        memberships.delete(gameId);
        if (mode && mode !== 'AI') {
          const absent = async () => !(await io.in(participantRoom(gameId)).fetchSockets())
            .some(peer => peer.rooms.has(userRoom(userId)));
          if (await absent()) {
            const game = await games.disconnect(gameId, userId, absent);
            if (await absent()) {
              const since = game.disconnectedAt[sideOf(game, userId)];
              memberPresence(gameId, false, since ? +since : null);
            }
          }
        }
      }
      handle('game:leave', gameInput, ({ gameId }) => leave(gameId), { role: null });
      handle('watch:join', gameInput, async ({ gameId }) => {
        await games.withCurrentGame(gameId, async game => {
          if (!isPublicGame(game)) throw notFound('Game not found.');
          if (memberships.has(gameId)) throw forbidden();
          if (!watches.has(gameId) && watches.size >= 20) throw new ArenaError(429, 'ROOM_LIMIT', 'Leave another watch room first.');
          const state = await snapshot(game);
          if (!socket.connected) return;
          watches.add(gameId);
          await socket.join([room(gameId), watchingRoom(gameId)]);
          socket.emit('game:state', { ...state, viewers: viewers(gameId) });
          io.to(room(gameId)).emit('watch:viewers', { gameId, viewers: viewers(gameId) });
        });
        return { gameId };
      }, { role: null, max: 3 });
      handle('watch:leave', gameInput, ({ gameId }) => watches.has(gameId) ? leave(gameId) : null, { role: null });

      handle('game:move', gameInput.extend(moveInput.shape), async ({ gameId, ...input }) => {
        const game = await games.move(gameId, userId, input);
        return { moveNo: game.moves.length };
      });
      for (const action of ['resign', 'abort', 'draw-offer', 'draw-accept', 'draw-decline']) {
        handle(`game:${action}`, gameInput, async ({ gameId }) => ({
          status: (await games.action(gameId, userId, action)).status,
        }), { max: 3 });
      }
      handle('game:takeback-request', gameInput, async ({ gameId }) => ({
        offer: (await games.takeback(gameId, userId, 'request')).takebackOffer,
      }), { max: 3 });
      for (const decision of ['accept', 'decline']) {
        handle(`game:takeback-${decision}`, takebackResponse, async ({ gameId, offerId }) => ({
          positionRevision: (await games.takeback(gameId, userId, decision, offerId)).takebacks.length,
        }), { max: 3 });
      }
      handle('game:claim-win', gameInput, async ({ gameId }) => {
        if (!memberships.has(gameId)) throw forbidden();
        const game = await games.load(gameId);
        const side = games.requireMember(game, userId);
        const opponent = playerAt(game, opposite(side));
        const absent = async () => !(await io.in(participantRoom(gameId)).fetchSockets())
          .some(peer => peer.rooms.has(userRoom(opponent)));
        const finished = await games.action(gameId, userId, 'claim-win', false, absent);
        return { status: finished.status };
      }, { max: 3 });
      handle('game:rematch', gameInput, async ({ gameId }) => ({
        gameId: (await games.requestRematch(gameId, userId)).rematchGameId ?? null,
      }), { max: 3 });

      handle('chat:message', chatInput, ({ gameId, text }, user) => games.withCurrentGame(gameId, async game => {
        if (!sideOf(game, userId) || game.mode === 'AI') throw forbidden();
        if (game.chatDisabled || game.status !== 'ACTIVE') throw new ArenaError(409, 'CHAT_UNAVAILABLE', 'Chat is unavailable.');
        const message = { userId, username: user.username, text: cleanChat(text), at: new Date() };
        const saved = await Chat.create({ ...message, gameId });
        const payload = { gameId, _id: saved.id, ...message };
        const mutedRooms = ['w', 'b'].filter(side => game.chatMutedBy?.[side]).map(side => userRoom(playerAt(game, side)));
        io.to(participantRoom(gameId)).except(mutedRooms).emit('chat:message', payload);
        return payload;
      }), { max: 2 });
      handle('chat:toggle', chatToggle, ({ gameId, disabled }) => games.withCurrentGame(gameId, async game => {
        games.requireMember(game, userId);
        await game.constructor.updateOne({ _id: gameId }, { $set: { chatDisabled: disabled }, $inc: { __v: 1 } });
        io.to(participantRoom(gameId)).emit('chat:toggle', { gameId, disabled });
        return { disabled };
      }), { max: 2 });
      handle('chat:mute', chatMute, ({ gameId, muted }) => games.withCurrentGame(gameId, async game => {
        const side = games.requireMember(game, userId);
        const state = muted ? { muted } : { muted, chat: await chatHistory(game.id) };
        if (Boolean(game.chatMutedBy?.[side]) !== muted) {
          game.set(`chatMutedBy.${side}`, muted);
          await game.save();
          notifyUser(userId, 'chat:mute', { gameId, ...state });
        }
        return state;
      }), { max: 2 });

      socket.on('disconnect', () => {
        if (identity) track(queue.leave(userId, socket.id, true)).catch(console.error);
        for (const gameId of new Set([...watches, ...memberships.keys()])) track(leave(gameId)).catch(console.error);
      });
    });
    return queue;
  }

  return { io, bind, publish, online, viewers, notifyUser, disconnectUser, disconnectSession,
    drain: () => Promise.allSettled(pending) };
}
