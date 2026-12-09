/**
 * useWatchRoom — read-only Socket.IO integration for spectating.
 * No auth required; connects as a guest watcher.
 */
import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

const INITIAL = {
  fen:         'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves:       [],
  clocks:      { wMs: 0, bMs: 0, lastMoveAt: null },
  turn:        'w',
  status:      'WAITING',
  result:      null,
  endReason:   null,
  white:       null,
  black:       null,
  timeControl: null,
  viewers:     0,
  chatMessages: [],
};

export function useWatchRoom(gameId) {
  const [state, setState] = useState(INITIAL);
  const [connStatus, setConn] = useState('disconnected');

  useEffect(() => {
    if (!gameId) return;

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });

    function onConnect() {
      setConn('connected');
      socket.emit('watch:join', { gameId });
    }

    function onDisconnect() { setConn('disconnected'); }
    function onReconnectAttempt() { setConn('reconnecting'); }
    function onReconnect() {
      setConn('connected');
      socket.emit('watch:join', { gameId });
    }

    function onGameState(data) {
      setState({
        fen:         data.fen,
        moves:       data.moves ?? [],
        clocks:      data.clocks,
        turn:        data.turn,
        status:      data.status,
        result:      data.result ?? null,
        endReason:   data.endReason ?? null,
        white:       data.white,
        black:       data.black,
        timeControl: data.timeControl,
        viewers:     data.viewers ?? 0,
        chatMessages: [],
      });
    }

    function onGameMoved(data) {
      setState(prev => ({
        ...prev,
        fen:    data.fen,
        turn:   data.turn,
        clocks: data.clocks,
        moves:  [...prev.moves, { san: data.san, uci: data.uci, fen: data.fen }],
      }));
    }

    function onGameOver(data) {
      setState(prev => ({
        ...prev,
        status:    'FINISHED',
        result:    data.result,
        endReason: data.reason,
      }));
    }

    function onViewers(data) {
      setState(prev => ({ ...prev, viewers: data.count }));
    }

    socket.on('connect',    onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.io.on('reconnect', onReconnect);
    socket.on('game:state',   onGameState);
    socket.on('game:moved',   onGameMoved);
    socket.on('game:over',    onGameOver);
    socket.on('watch:viewers', onViewers);

    return () => {
      socket.disconnect();
    };
  }, [gameId]);

  return { state, connStatus };
}
