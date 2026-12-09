/**
 * useGameRoom — the core Socket.IO integration for a live game.
 *
 * Responsibilities:
 *  - Connect (or reuse) the socket with the current JWT
 *  - Join the game room and request a full state snapshot
 *  - Handle all inbound game events (game:state, game:moved, game:error, game:over,
 *    opponent:status, chat:message)
 *  - Expose send helpers (move, resign, drawOffer, drawAccept, abort, chat)
 *  - Track connection status for the badge
 *  - On reconnect, re-request a fresh snapshot (full state restore)
 *  - Clean up listeners and leave the room on unmount
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  connectSocket,
  joinGameRoom,
  sendMove,
  sendResign,
  sendDrawOffer,
  sendDrawAccept,
  sendAbort,
  sendChatMessage,
} from '../lib/socket.js';

const INITIAL_STATE = {
  fen:        'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves:      [],       // [{ san, uci, fen, by, timeLeftMs }]
  clocks:     { wMs: 0, bMs: 0, lastMoveAt: null },
  turn:       'w',
  status:     'WAITING',
  result:     null,
  endReason:  null,
  ratingDelta: null,
  white:      null,
  black:      null,
  timeControl: null,
  rated:      false,
  chatMessages: [],
};

export function useGameRoom(gameId, token) {
  const [state, setState]       = useState(INITIAL_STATE);
  const [connStatus, setConn]   = useState('disconnected');
  const [pendingMove, setPending] = useState(false);
  const [opponentStatus, setOpponent] = useState({ connected: true });
  const [gameOver, setGameOver] = useState(null); // { result, reason, ratingDelta }

  // Track whether we've received the initial snapshot
  const snapshotReceived = useRef(false);
  const socketRef = useRef(null);

  // ── Connect & setup ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!gameId || !token) return;

    const socket = connectSocket(token);
    socketRef.current = socket;

    function onConnect() {
      setConn('connected');
      // Re-request full snapshot every time we (re)connect
      joinGameRoom(gameId);
    }

    function onDisconnect() {
      setConn('disconnected');
    }

    function onReconnectAttempt() {
      setConn('reconnecting');
    }

    function onReconnect() {
      setConn('connected');
      // Resync: request full snapshot again
      joinGameRoom(gameId);
    }

    // ── Inbound events ─────────────────────────────────────────────────────────

    /**
     * game:state — full snapshot from the server.
     * Sent on join and after reconnect.
     */
    function onGameState(data) {
      snapshotReceived.current = true;
      setState({
        fen:         data.fen,
        moves:       data.moves ?? [],
        clocks:      data.clocks,
        turn:        data.turn,
        status:      data.status,
        result:      data.result ?? null,
        endReason:   data.endReason ?? null,
        ratingDelta: data.ratingDelta ?? null,
        white:       data.white,
        black:       data.black,
        timeControl: data.timeControl,
        rated:       data.rated ?? false,
        chatMessages: data.chatMessages ?? [],
      });
      setPending(false);

      if (data.status === 'FINISHED' || data.status === 'ABORTED') {
        setGameOver({
          result:      data.result,
          reason:      data.endReason,
          ratingDelta: data.ratingDelta,
        });
      }
    }

    /**
     * game:moved — a move was accepted; apply the new FEN and clocks.
     */
    function onGameMoved(data) {
      setPending(false);
      setState(prev => ({
        ...prev,
        fen:    data.fen,
        turn:   data.turn,
        clocks: data.clocks,
        moves:  [
          ...prev.moves,
          { san: data.san, uci: data.uci, fen: data.fen, by: data.by },
        ],
      }));
    }

    /**
     * game:error — server rejected the move.
     */
    function onGameError(data) {
      setPending(false);
      console.warn('[game] error:', data.code);
    }

    /**
     * game:over — game has ended.
     */
    function onGameOver(data) {
      setPending(false);
      setState(prev => ({
        ...prev,
        status:      'FINISHED',
        result:      data.result,
        endReason:   data.reason,
        ratingDelta: data.ratingDelta ?? null,
      }));
      setGameOver({
        result:      data.result,
        reason:      data.reason,
        ratingDelta: data.ratingDelta ?? null,
      });
    }

    /**
     * opponent:status — opponent connected/disconnected.
     */
    function onOpponentStatus(data) {
      setOpponent(data);
    }

    /**
     * chat:message — incoming chat message.
     */
    function onChatMessage(data) {
      setState(prev => ({
        ...prev,
        chatMessages: [...prev.chatMessages, data],
      }));
    }

    // Register listeners
    socket.on('connect',           onConnect);
    socket.on('disconnect',        onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.io.on('reconnect',      onReconnect);
    socket.on('game:state',        onGameState);
    socket.on('game:moved',        onGameMoved);
    socket.on('game:error',        onGameError);
    socket.on('game:over',         onGameOver);
    socket.on('opponent:status',   onOpponentStatus);
    socket.on('chat:message',      onChatMessage);

    // Initial join
    if (socket.connected) {
      onConnect();
    } else {
      socket.connect();
    }

    return () => {
      socket.off('connect',           onConnect);
      socket.off('disconnect',        onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.io.off('reconnect',      onReconnect);
      socket.off('game:state',        onGameState);
      socket.off('game:moved',        onGameMoved);
      socket.off('game:error',        onGameError);
      socket.off('game:over',         onGameOver);
      socket.off('opponent:status',   onOpponentStatus);
      socket.off('chat:message',      onChatMessage);
    };
  }, [gameId, token]);

  // ── Send helpers ─────────────────────────────────────────────────────────────

  const submitMove = useCallback((uci, promotion) => {
    if (pendingMove) return;
    const moveNo = state.moves.length;
    setPending(true);
    sendMove(gameId, uci, moveNo, promotion);
    // Timeout guard: if server doesn't respond in 5 s, clear pending
    const t = setTimeout(() => setPending(false), 5000);
    return () => clearTimeout(t);
  }, [gameId, pendingMove, state.moves.length]);

  const resign    = useCallback(() => sendResign(gameId),    [gameId]);
  const drawOffer = useCallback(() => sendDrawOffer(gameId), [gameId]);
  const drawAccept = useCallback(() => sendDrawAccept(gameId), [gameId]);
  const abort     = useCallback(() => sendAbort(gameId),     [gameId]);
  const chat      = useCallback((text) => sendChatMessage(gameId, text), [gameId]);

  return {
    state,
    connStatus,
    pendingMove,
    opponentStatus,
    gameOver,
    setGameOver,
    submitMove,
    resign,
    drawOffer,
    drawAccept,
    abort,
    chat,
  };
}
