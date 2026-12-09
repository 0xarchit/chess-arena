import { io } from 'socket.io-client'
import { API_BASE, ApiError, USE_MOCK, recoverSocketSession } from './client.js'

export function createSocket(token) {
  if (USE_MOCK) return null
  const origin = import.meta.env.VITE_SOCKET_URL || new URL(API_BASE, window.location.origin).origin
  const socket = io(origin, { autoConnect: false, forceNew: true, auth: token ? { token } : {} })
  if (token) {
    socket.on('connect_error', error => {
      void recoverSocketSession(token, error.data?.code).catch(() => {})
    })
    socket.on('disconnect', reason => {
      if (reason === 'io server disconnect') socket.connect()
    })
  }
  return socket
}

export async function send(socket, name, payload) {
  if (!socket?.connected) throw new ApiError('SOCKET_UNAVAILABLE', 'The live connection is unavailable.', 0)
  let response
  try {
    response = await socket.timeout(7500).emitWithAck(name, payload)
  } catch {
    throw new ApiError('SOCKET_TIMEOUT', 'The server did not confirm the action. Try again.', 0)
  }
  if (!response?.success) {
    throw new ApiError(response?.error?.code || 'REALTIME_ERROR', response?.error?.message || 'Unable to complete this action.', 0)
  }
  return response.data
}
