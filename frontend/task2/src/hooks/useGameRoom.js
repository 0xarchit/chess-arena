import { useState, useEffect, useRef, useCallback } from 'react';
import { connectSocket, joinGameRoom, sendMove, sendResign, sendDrawOffer, sendDrawAccept, sendAbort, sendChatMessage } from '../lib/socket.js';

const INIT = {
  fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves: [], clocks: { wMs: 0, bMs: 0, lastMoveAt: null },
  turn: 'w', status: 'WAITING', result: null, endReason: null,
  ratingDelta: null, white: null, black: null, timeControl: null,
  rated: false, chatMessages: [],
};

export function useGameRoom(gameId, token) {
  const [state, setState]         = useState(INIT);
  const [connStatus, setConn]     = useState('disconnected');
  const [pendingMove, setPending] = useState(false);
  const [opponentStatus, setOpp]  = useState({ connected: true });
  const [gameOver, setGameOver]   = useState(null);

  useEffect(() => {
    if (!gameId || !token) return;
    const socket = connectSocket(token);

    const onConnect    = () => { setConn('connected'); joinGameRoom(gameId); };
    const onDisconnect = () => setConn('disconnected');
    const onReconnAttempt = () => setConn('reconnecting');
    const onReconnect  = () => { setConn('connected'); joinGameRoom(gameId); };

    const onGameState = data => {
      setState({ fen: data.fen, moves: data.moves ?? [], clocks: data.clocks, turn: data.turn,
        status: data.status, result: data.result ?? null, endReason: data.endReason ?? null,
        ratingDelta: data.ratingDelta ?? null, white: data.white, black: data.black,
        timeControl: data.timeControl, rated: data.rated ?? false, chatMessages: data.chatMessages ?? [] });
      setPending(false);
      if (data.status === 'FINISHED' || data.status === 'ABORTED')
        setGameOver({ result: data.result, reason: data.endReason, ratingDelta: data.ratingDelta });
    };

    const onMoved = data => {
      setPending(false);
      setState(p => ({ ...p, fen: data.fen, turn: data.turn, clocks: data.clocks,
        moves: [...p.moves, { san: data.san, uci: data.uci, fen: data.fen, by: data.by }] }));
    };

    const onError = data => { setPending(false); console.warn('[game] error:', data.code); };

    const onOver = data => {
      setPending(false);
      setState(p => ({ ...p, status: 'FINISHED', result: data.result, endReason: data.reason, ratingDelta: data.ratingDelta ?? null }));
      setGameOver({ result: data.result, reason: data.reason, ratingDelta: data.ratingDelta ?? null });
    };

    const onChat = data => setState(p => ({ ...p, chatMessages: [...p.chatMessages, data] }));

    socket.on('connect',           onConnect);
    socket.on('disconnect',        onDisconnect);
    socket.io.on('reconnect_attempt', onReconnAttempt);
    socket.io.on('reconnect',      onReconnect);
    socket.on('game:state',        onGameState);
    socket.on('game:moved',        onMoved);
    socket.on('game:error',        onError);
    socket.on('game:over',         onOver);
    socket.on('opponent:status',   d => setOpp(d));
    socket.on('chat:message',      onChat);

    if (socket.connected) onConnect(); else socket.connect();

    return () => {
      socket.off('connect', onConnect); socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnAttempt); socket.io.off('reconnect', onReconnect);
      socket.off('game:state', onGameState); socket.off('game:moved', onMoved);
      socket.off('game:error', onError); socket.off('game:over', onOver);
      socket.off('opponent:status'); socket.off('chat:message', onChat);
    };
  }, [gameId, token]);

  const submitMove = useCallback((uci, promotion) => {
    if (pendingMove) return;
    setPending(true);
    sendMove(gameId, uci, state.moves.length, promotion);
    const t = setTimeout(() => setPending(false), 5000);
    return () => clearTimeout(t);
  }, [gameId, pendingMove, state.moves.length]);

  return {
    state, connStatus, pendingMove, opponentStatus, gameOver, setGameOver,
    submitMove,
    resign:      () => sendResign(gameId),
    drawOffer:   () => sendDrawOffer(gameId),
    drawAccept:  () => sendDrawAccept(gameId),
    abort:       () => sendAbort(gameId),
    chat:        (text) => sendChatMessage(gameId, text),
  };
}
