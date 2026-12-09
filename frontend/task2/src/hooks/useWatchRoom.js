import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';
const INIT = {
  fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves: [], clocks: { wMs: 0, bMs: 0, lastMoveAt: null },
  turn: 'w', status: 'WAITING', result: null, endReason: null,
  white: null, black: null, timeControl: null, viewers: 0,
};

export function useWatchRoom(gameId) {
  const [state, setState] = useState(INIT);
  const [connStatus, setConn] = useState('disconnected');

  useEffect(() => {
    if (!gameId) return;
    const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });

    socket.on('connect',    () => { setConn('connected'); socket.emit('watch:join', { gameId }); });
    socket.on('disconnect', () => setConn('disconnected'));
    socket.io.on('reconnect_attempt', () => setConn('reconnecting'));
    socket.io.on('reconnect', () => { setConn('connected'); socket.emit('watch:join', { gameId }); });

    socket.on('game:state', data => setState({
      fen: data.fen, moves: data.moves ?? [], clocks: data.clocks, turn: data.turn,
      status: data.status, result: data.result ?? null, endReason: data.endReason ?? null,
      white: data.white, black: data.black, timeControl: data.timeControl, viewers: data.viewers ?? 0,
    }));
    socket.on('game:moved', data => setState(p => ({
      ...p, fen: data.fen, turn: data.turn, clocks: data.clocks,
      moves: [...p.moves, { san: data.san, uci: data.uci, fen: data.fen }],
    })));
    socket.on('game:over',      data => setState(p => ({ ...p, status: 'FINISHED', result: data.result, endReason: data.reason })));
    socket.on('watch:viewers',  data => setState(p => ({ ...p, viewers: data.count })));

    return () => socket.disconnect();
  }, [gameId]);

  return { state, connStatus };
}
