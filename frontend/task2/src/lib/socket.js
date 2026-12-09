import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';
let socket = null;

export function connectSocket(token) {
  if (socket && socket.connected) return socket;
  if (socket) { socket.auth = { token }; socket.connect(); return socket; }
  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
  socket.on('connect_error', err => console.error('[socket]', err.message));
  return socket;
}

export function getSocket()      { return socket; }
export function disconnectSocket() { if (socket) { socket.disconnect(); socket = null; } }

export const joinQueue       = (tc, rated = true) => socket?.emit('queue:join',       { timeControl: tc, rated });
export const leaveQueue      = ()                 => socket?.emit('queue:leave');
export const joinGameRoom    = (gameId)           => socket?.emit('game:join',         { gameId });
export const sendMove        = (gameId, uci, moveNo, promo) => socket?.emit('game:move', { gameId, uci, moveNo, ...(promo && { promotion: promo }) });
export const sendResign      = (gameId)           => socket?.emit('game:resign',       { gameId });
export const sendDrawOffer   = (gameId)           => socket?.emit('game:draw-offer',   { gameId });
export const sendDrawAccept  = (gameId)           => socket?.emit('game:draw-accept',  { gameId });
export const sendAbort       = (gameId)           => socket?.emit('game:abort',        { gameId });
export const sendChatMessage = (gameId, text)     => socket?.emit('chat:message',      { gameId, text });
export const joinWatchRoom   = (gameId)           => socket?.emit('watch:join',        { gameId });
