/**
 * Session persistence + credentials for Socket.IO.
 *
 * Contract for the live-game owner (Frontend 2): to connect the game socket,
 * call `getSocketCredentials()` and send the returned token in the Socket.IO
 * handshake (`auth: { token }`); the server verifies the same JWT as REST.
 */
import { getAccessToken, setAccessToken } from '../api/client.js'

const LS_USER = 'ca.sessionUser'
const SESSION_TTL_MS = 24 * 60 * 60 * 1000 // align with backend token expiry when agreed

function readPersisted() {
  const token = getAccessToken()
  const raw = localStorage.getItem(LS_USER)
  if (!token || !raw) return null
  try {
    const { user, savedAt } = JSON.parse(raw)
    if (Date.now() - savedAt > SESSION_TTL_MS) return null
    return { user, savedAt }
  } catch {
    return null
  }
}

export function persistSession(user, token) {
  if (token) setAccessToken(token)
  localStorage.setItem(LS_USER, JSON.stringify({ user, savedAt: Date.now() }))
}

export function clearSession() {
  setAccessToken(null)
  localStorage.removeItem(LS_USER)
}

export function restoreSession() {
  const persisted = readPersisted()
  return persisted ? persisted.user : null
}

export function getSocketCredentials() {
  return { token: getAccessToken() }
}
