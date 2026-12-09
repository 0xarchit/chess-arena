/**
 * Singleton Socket.IO client.
 *
 * Usage:
 *   import { getSocket, connectSocket, disconnectSocket } from './socket';
 *
 * The socket is lazy-created on first connect call and reused across
 * the session.  Pass the JWT token so the server can authenticate the
 * connection.
 */
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

let socket = null;

/**
 * Connect (or reconnect) the socket with the given auth token.
 * Safe to call multiple times — returns the same instance.
 */
export function connectSocket(token) {
  if (socket && socket.connected) return socket;

  if (socket) {
    // Update auth token and reconnect
    socket.auth = { token };
    socket.connect();
    return socket;
  }

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });

  socket.on('connect_error', (err) => {
    console.error('[socket] connect error:', err.message);
  });

  return socket;
}

/** Return the existing socket (may be null if never connected). */
export function getSocket() {
  return socket;
}

/** Fully disconnect and destroy the socket. */
export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

// ── Queue helpers ──────────────────────────────────────────────────────────────

export function joinQueue(timeControl, rated = true) {
  socket?.emit('queue:join', { timeControl, rated });
}

export function leaveQueue() {
  socket?.emit('queue:leave');
}

// ── Game room helpers ──────────────────────────────────────────────────────────

export function joinGameRoom(gameId) {
  socket?.emit('game:join', { gameId });
}

export function sendMove(gameId, uci, moveNo, promotion = null) {
  const payload = { gameId, uci, moveNo };
  if (promotion) payload.promotion = promotion;
  socket?.emit('game:move', payload);
}

export function sendResign(gameId) {
  socket?.emit('game:resign', { gameId });
}

export function sendDrawOffer(gameId) {
  socket?.emit('game:draw-offer', { gameId });
}

export function sendDrawAccept(gameId) {
  socket?.emit('game:draw-accept', { gameId });
}

export function sendAbort(gameId) {
  socket?.emit('game:abort', { gameId });
}

export function sendChatMessage(gameId, text) {
  socket?.emit('chat:message', { gameId, text });
}

export function joinWatchRoom(gameId) {
  socket?.emit('watch:join', { gameId });
}
