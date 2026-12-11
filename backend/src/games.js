import { randomInt, randomUUID } from 'node:crypto';
import { Chess } from 'chess.js';
import mongoose from 'mongoose';
import { Chat, Game, User } from './db.js';
import { ArenaError, notFound } from './http.js';
import { forbidden } from './auth.js';
import {
  controls, displayClocks, DRAW, opposite, playerAt, replay, sideOf, terminal, timeExpired, win,
} from './chess.js';
import { recordResult, revertResult } from './rating.js';

const open = ['WAITING', 'ACTIVE'];
const gameOver = () => new ArenaError(409, 'GAME_OVER', 'This game has already ended.');
const notActive = () => new ArenaError(409, 'GAME_NOT_ACTIVE', 'The game is waiting for both players.');
const illegal = () => new ArenaError(400, 'ILLEGAL_MOVE', 'That move is illegal.');
export const conflict = message => new ArenaError(409, 'CONFLICT', message);
export const claimDelayMs = 60000;
export const publicGameFilter = Object.freeze({
  mode: { $ne: 'AI' }, 'spectatorConsent.w': true, 'spectatorConsent.b': true,
});

export function isPublicGame(game) {
  return game.mode !== 'AI' && game.spectatorConsent?.w === true && game.spectatorConsent?.b === true;
}

export function gameVisibility(game, userId) {
  const side = game.mode !== 'AI' && sideOf(game, userId);
  return {
    public: isPublicGame(game),
    ...(side && {
      optedIn: game.spectatorConsent?.[side] === true,
      opponentOptedIn: game.spectatorConsent?.[opposite(side)] === true,
      revision: game.spectatorConsent?.revision ?? 0,
    }),
  };
}

function moveUci({ uci, promotion }) {
  if (uci[4] && promotion && uci[4] !== promotion) throw illegal();
  return uci.length === 4 && promotion ? uci + promotion : uci;
}

export function createGameService(config, publish, trackDeadline = () => {}) {
  const locks = new Map();

  function serial(gameId, task) {
    const operation = (locks.get(gameId) ?? Promise.resolve()).catch(() => {}).then(task);
    locks.set(gameId, operation);
    return operation.finally(() => {
      if (locks.get(gameId) === operation) locks.delete(gameId);
    });
  }

  async function load(gameId, session) {
    const game = await Game.findById(gameId).session(session ?? null);
    if (!game) throw notFound('Game not found.');
    return game;
  }

  async function create({ first, second, label, rated, mode, colour = 'random', aiLevel }, session) {
    const firstWhite = colour === 'random' ? randomInt(2) === 0 : colour === 'w';
    const ai = mode === 'AI';
    const now = Date.now();
    const { baseMs, incMs, category } = controls[label];
    const fen = new Chess().fen();
    const [game] = await Game.create([{
      white: firstWhite ? first : second, black: firstWhite ? second : first,
      mode, rated: ai ? false : rated, aiLevel,
      status: ai ? 'ACTIVE' : 'WAITING',
      timeControl: { label, baseMs, incMs, category },
      initialFen: fen, fen, turn: 'w',
      clocks: { wMs: baseMs, bMs: baseMs, lastMoveAt: ai ? new Date(now) : null },
      deadlineAt: new Date(now + (ai ? baseMs : config.ABORT_WINDOW_MS)),
    }], { session });
    if (!session) trackCreated(game);
    return game;
  }

  function trackCreated(game) {
    trackDeadline(game);
  }

  async function finish(game, ending, now, session) {
    const aborted = ending.result === '*';
    const clocks = displayClocks(game, now);
    game.clocks = { wMs: clocks.w, bMs: clocks.b, lastMoveAt: null };
    game.status = aborted ? 'ABORTED' : 'FINISHED';
    game.result = ending.result;
    game.endReason = ending.reason;
    game.endedAt = new Date(now);
    game.deadlineAt = null;
    game.drawOffer = undefined;
    game.takebackOffer = undefined;
    if (!aborted) await recordResult(game, session, config.ELO_K);
    return game.save({ session });
  }

  async function change(gameId, update, afterCommit) {
    return serial(gameId, async () => {
      const result = await mongoose.connection.transaction(async session => {
        const game = await load(gameId, session);
        return update(game, session, Date.now());
      });
      trackDeadline(result.game);
      if (result.rematch) trackCreated(result.rematch);
      if (result.changed) await publish(result);
      if (result.error) throw result.error;
      if (afterCommit) await afterCommit(result.game);
      return result.game;
    });
  }

  function withCurrentGame(gameId, receive) {
    return serial(gameId, async () => receive(await load(gameId)));
  }

  async function expireIfDue(game, session, now) {
    const ending = open.includes(game.status) ? timeExpired(game, now) : null;
    if (!ending) return null;
    await finish(game, ending, now, session);
    return { game, changed: true, ended: true };
  }

  function requireMember(game, userId) {
    const side = sideOf(game, userId);
    if (!side || game.mode === 'AI') throw forbidden();
    return side;
  }

  function setSpectatorConsent(gameId, userId, allowed) {
    return change(gameId, async (game, session) => {
      const side = requireMember(game, userId);
      if (Boolean(game.spectatorConsent?.[side]) === allowed) return { game };
      const wasPublic = isPublicGame(game);
      game.set(`spectatorConsent.${side}`, allowed);
      game.set('spectatorConsent.revision', (game.spectatorConsent?.revision ?? 0) + 1);
      await game.save({ session });
      return { game, changed: true, consentChanged: true, visibilityChanged: wasPublic !== isPublicGame(game) };
    });
  }

  async function join(gameId, userId, afterJoin) {
    return change(gameId, async (game, session, now) => {
      const side = sideOf(game, userId);
      if (!side) throw forbidden();
      const expired = await expireIfDue(game, session, now);
      if (expired) return expired;
      if (game.mode === 'AI') return { game };
      if (game.status === 'ACTIVE' && game.disconnectedAt[side]) {
        game.disconnectedAt[side] = undefined;
        await game.save({ session });
      }
      if (game.status !== 'WAITING' || game.joined.includes(userId)) return { game };
      game.joined.push(userId);
      const started = game.joined.length === 2;
      if (started) {
        game.status = 'ACTIVE';
        game.deadlineAt = new Date(now + config.ABORT_WINDOW_MS);
      }
      await game.save({ session });
      return { game, changed: started, started };
    }, afterJoin);
  }

  async function disconnect(gameId, userId, stillAbsent) {
    return change(gameId, async (game, session, now) => {
      const side = requireMember(game, userId);
      if (game.status === 'ACTIVE' && !game.disconnectedAt[side] && await stillAbsent()) {
        game.disconnectedAt[side] = new Date(now);
        await game.save({ session });
      }
      return { game };
    });
  }

  async function move(gameId, userId, input, ai = false) {
    return change(gameId, async (game, session, now) => {
      const side = sideOf(game, userId);
      if (!side || ai !== (game.mode === 'AI')) throw forbidden();
      if (ai && input.moveNo <= game.moves.length && game.moves[input.moveNo - 1].uci === moveUci(input)) {
        return (await expireIfDue(game, session, now)) ?? { game };
      }
      if (!open.includes(game.status)) throw gameOver();
      const expired = await expireIfDue(game, session, now);
      if (expired) return { ...expired, error: gameOver() };
      if (game.status !== 'ACTIVE') throw notActive();
      if (!ai && side !== game.turn) throw new ArenaError(409, 'NOT_YOUR_TURN', 'Wait for your turn.');
      if (input.moveNo !== game.moves.length + 1 || (input.positionRevision ?? 0) !== game.takebacks.length) {
        throw new ArenaError(409, 'STALE_MOVE', 'The board has changed. Resync and try again.');
      }
      const board = replay(game);
      const uci = moveUci(input);
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci[4];
      const legal = board.moves({ square: from, verbose: true })
        .some(candidate => candidate.to === to && candidate.promotion === promotion);
      if (!legal) throw illegal();
      const played = board.move({ from, to, promotion });
      const colour = game.turn;
      const clocks = displayClocks(game, now);
      clocks[colour] += game.timeControl.incMs;
      game.moves.push({
        uci, san: played.san, fen: board.fen(), by: colour,
        timeLeftMs: clocks[colour], at: new Date(now),
      });
      game.fen = board.fen();
      game.turn = board.turn();
      game.clocks = { wMs: clocks.w, bMs: clocks.b, lastMoveAt: new Date(now) };
      game.deadlineAt = new Date(now + clocks[game.turn]);
      if (game.drawOffer && game.drawOffer !== colour) game.drawOffer = undefined;
      game.takebackOffer = undefined;
      const ending = terminal(board);
      if (ending) await finish(game, ending, now, session);
      else await game.save({ session });
      return { game, changed: true, moved: true, ended: Boolean(ending) };
    });
  }

  async function action(gameId, userId, actionName, ai = false, opponentAbsent) {
    return change(gameId, async (game, session, now) => {
      const side = ai ? sideOf(game, userId) : requireMember(game, userId);
      if (!side || ai !== (game.mode === 'AI')) throw forbidden();
      if (!open.includes(game.status)) throw gameOver();
      const expired = await expireIfDue(game, session, now);
      if (expired) return { ...expired, error: gameOver() };
      if (actionName === 'abort' && game.moves.length + game.takebacks.length < 2) {
        await finish(game, { result: '*', reason: 'ABORT' }, now, session);
        return { game, changed: true, ended: true };
      }
      if (game.status !== 'ACTIVE') throw notActive();
      if (actionName === 'draw-offer' && !ai) {
        if (game.drawOffer) throw conflict('A draw offer is already pending.');
        game.drawOffer = side;
        await game.save({ session });
        return { game, changed: true, offered: true };
      }
      if (actionName === 'draw-decline' && game.drawOffer === opposite(side)) {
        game.drawOffer = undefined;
        await game.save({ session });
        return { game, changed: true, declined: true };
      }
      let ending;
      if (actionName === 'resign') ending = { result: win(opposite(side)), reason: 'RESIGN' };
      if (actionName === 'draw-accept' && game.drawOffer === opposite(side)) ending = { result: DRAW, reason: 'AGREEMENT' };
      if (actionName === 'claim-win') {
        const since = game.disconnectedAt[opposite(side)];
        if (!since || now - +since < claimDelayMs || !(await opponentAbsent())) {
          throw conflict('The opponent must be disconnected for 60 seconds.');
        }
        ending = { result: win(side), reason: 'DISCONNECT' };
      }
      if (!ending) throw conflict('That action is unavailable.');
      await finish(game, ending, now, session);
      return { game, changed: true, ended: true };
    });
  }

  async function takeback(gameId, userId, decision, offerId) {
    return change(gameId, async (game, session, now) => {
      const side = requireMember(game, userId);
      if (!open.includes(game.status)) throw gameOver();
      const expired = await expireIfDue(game, session, now);
      if (expired) return { ...expired, error: gameOver() };
      if (game.status !== 'ACTIVE') throw notActive();
      if (game.rated || !game.moves.length) throw conflict('Takebacks require an active casual game with at least one move.');

      const offer = game.takebackOffer;
      if (decision === 'request') {
        if (offer) throw conflict('A takeback request is already pending.');
        game.takebackOffer = { id: randomUUID(), colour: side };
        await game.save({ session });
        return { game, changed: true, takeback: { type: 'request', offer: game.takebackOffer } };
      }
      if (!offer || offer.id !== offerId || offer.colour !== opposite(side)) {
        throw conflict('There is no matching takeback request from your opponent.');
      }

      game.takebackOffer = undefined;
      if (decision === 'accept') {
        const undone = game.moves.pop();
        game.takebacks.push({ move: undone.toObject(), requestedBy: offer.colour, at: new Date(now) });
        const previous = game.moves.at(-1);
        const remaining = colour => game.moves.findLast(move => move.by === colour)?.timeLeftMs ?? game.timeControl.baseMs;
        game.fen = previous?.fen ?? game.initialFen;
        game.turn = undone.by;
        game.clocks = { wMs: remaining('w'), bMs: remaining('b'), lastMoveAt: new Date(now) };
        game.deadlineAt = new Date(now + remaining(undone.by));
        game.drawOffer = undefined;
      }
      await game.save({ session });
      return { game, changed: true, takeback: { type: decision, offer } };
    });
  }

  async function requestRematch(gameId, userId) {
    return change(gameId, async (game, session) => {
      requireMember(game, userId);
      if (!['FINISHED', 'ABORTED'].includes(game.status)) throw conflict('Finish the game before requesting a rematch.');
      if (game.rematchGameId || game.rematch.includes(userId)) return { game };
      game.rematch.push(userId);
      let rematch;
      if (game.rematch.length === 2) {
        const players = await User.countDocuments({ _id: { $in: [game.white, game.black] }, isBanned: false }).session(session);
        if (players !== 2) throw conflict('A player is unavailable.');
        rematch = await create({
          first: game.black, second: game.white, colour: 'w', label: game.timeControl.label,
          rated: game.rated, mode: game.mode,
        }, session);
        game.rematchGameId = rematch.id;
      }
      await game.save({ session });
      return { game, changed: true, rematchRequested: true, rematch };
    });
  }

  async function voidGame(gameId, onVoided) {
    return change(gameId, async (game, session) => {
      if (game.status === 'VOIDED') return { game };
      if (game.status !== 'FINISHED') throw conflict('Only a finished game can be voided.');
      await revertResult(game, session);
      game.status = 'VOIDED';
      await game.save({ session });
      await onVoided?.(session);
      return { game, changed: true, voided: true };
    });
  }

  function loadDeadlines() {
    return Game.find({ status: { $in: open }, deadlineAt: { $type: 'date' } })
      .select('status deadlineAt').lean();
  }

  function expire(gameId) {
    return change(gameId, async (game, session, now) => (await expireIfDue(game, session, now)) ?? { game });
  }

  return { create, load, withCurrentGame, join, disconnect, move, action, takeback, requestRematch, setSpectatorConsent,
    voidGame, expire, loadDeadlines, trackDeadline, trackCreated, requireMember };
}

export async function playerViews(games) {
  const ids = [...new Set(games.flatMap(game => [game.white, game.black]))].filter(id => id !== 'AI');
  const users = await User.find({ _id: { $in: ids } }).select('username ratings').lean();
  return new Map(users.map(user => [String(user._id), user]));
}

export function playerView(players, id, category) {
  return {
    id, username: id === 'AI' ? 'Stockfish' : players.get(id)?.username ?? 'Unknown player',
    rating: players.get(id)?.ratings?.[category] ?? null,
  };
}

export function gameView(game, players, viewerId, now = Date.now()) {
  const category = game.timeControl.category;
  const side = sideOf(game, viewerId);
  return {
    id: game.id ?? String(game._id), white: playerView(players, game.white, category), black: playerView(players, game.black, category),
    colour: side, timeControl: game.timeControl, visibility: gameVisibility(game, viewerId),
    mode: game.mode, rated: game.rated, aiLevel: game.aiLevel, status: game.status,
    initialFen: game.initialFen, fen: game.fen, turn: game.turn, moves: game.moves,
    moveNo: game.moves.length, clocks: displayClocks(game, now), serverTs: now,
    positionRevision: game.takebacks?.length ?? 0,
    ...(side && { takebackOffer: game.takebackOffer ?? null, rematchGameId: game.rematchGameId }),
    deadlineAt: game.deadlineAt, clockRunning: game.status === 'ACTIVE' && Boolean(game.clocks.lastMoveAt),
    result: game.result, reason: game.endReason, ratingBefore: game.ratingBefore, ratingDelta: game.ratingDelta,
    drawOffer: game.drawOffer, chatDisabled: game.chatDisabled,
    createdAt: game.createdAt, endedAt: game.endedAt,
  };
}

export function chatHistory(gameId) {
  return Chat.find({ gameId }).sort({ _id: 1 }).select('-gameId').lean();
}

export function participantView(game, players, userId, chat, now) {
  const view = gameView(game, players, userId, now);
  if (view.colour && game.mode !== 'AI') {
    view.opponentDisconnectedAt = game.disconnectedAt?.[opposite(view.colour)] ?? null;
    view.chatMuted = Boolean(game.chatMutedBy?.[view.colour]);
    view.chat = view.chatMuted ? [] : chat;
  }
  return view;
}

export async function snapshot(game, userId) {
  const side = sideOf(game, userId);
  const [players, chat] = await Promise.all([
    playerViews([game]),
    side && game.mode !== 'AI' && !game.chatMutedBy?.[side] ? chatHistory(game.id) : [],
  ]);
  return participantView(game, players, userId, chat);
}
