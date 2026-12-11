import { readSession, withSessionLock, writeSession } from '../auth/session.js'
import mockServer from './mockServer.js'

export const API_BASE = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '')
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

export class ApiError extends Error {
  constructor(code, message, status, details, retryAfterMs) {
    super(message)
    this.code = code
    this.status = status
    this.details = details
    this.retryAfterMs = retryAfterMs
  }
}

async function transport(method, path, { body, responseType, signal }, token) {
  if (USE_MOCK) return mockServer(method, path, { body, token })
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError('NETWORK_ERROR', 'Cannot reach the server. Check your connection.', 0)
  }

  if (res.ok && responseType === 'text') return res.text()
  let payload = null
  try {
    payload = await res.json()
  } catch {
    signal?.throwIfAborted()
  }

  if (!res.ok || payload?.success === false) {
    const err = payload?.error
    const retryAfter = res.headers.get('Retry-After')
    const retryMs = /^\d+$/.test(retryAfter ?? '') ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now()
    throw new ApiError(
      err?.code || 'REQUEST_FAILED',
      err?.message || `Request failed (${res.status})`,
      res.status,
      err?.details,
      Number.isFinite(retryMs) ? Math.max(1000, retryMs) : undefined,
    )
  }
  return payload?.data ?? payload
}

const invalidSession = error => error.status === 401 || error.code === 'ACCOUNT_BANNED'
const sameCredentials = (expected, current) =>
  current?.id === expected.id && current.accessToken === expected.accessToken

export function expireSession(session) {
  return withSessionLock(() => {
    if (sameCredentials(session, readSession())) writeSession(null)
  })
}

function rotate(session) {
  if (!session.refreshToken || Date.parse(session.refreshExpiresAt) <= Date.now()) return null
  return transport('POST', '/auth/refresh', {
    body: { refreshToken: session.refreshToken }, signal: AbortSignal.timeout(10000),
  })
}

function refreshSession(previous) {
  return withSessionLock(async () => {
    const current = readSession()
    if (current?.id !== previous.id) return null
    if (current.accessToken !== previous.accessToken) return current

    let tokens
    try {
      tokens = await rotate(current)
    } catch (error) {
      if (!invalidSession(error)) throw error
    }

    const latest = readSession()
    if (latest?.id !== current.id) return null
    if (!sameCredentials(current, latest)) return latest
    const updated = tokens ? { ...tokens, id: current.id } : null
    writeSession(updated)
    return updated
  })
}

export async function recoverSocketSession(token, code) {
  const session = readSession()
  if (!session || session.accessToken !== token) return
  if (code === 'UNAUTHENTICATED') await refreshSession(session)
  if (code === 'ACCOUNT_BANNED') await expireSession(session)
}

export async function signOut() {
  const session = readSession()
  if (!session) return
  const current = await withSessionLock(() => {
    const latest = readSession()
    if (latest?.id !== session.id) return null
    writeSession(null)
    return latest
  })
  if (current && !USE_MOCK) void revokeSession(current).catch(() => {})
}

async function revokeSession(session) {
  const logout = token => transport('POST', '/auth/logout', { signal: AbortSignal.timeout(10000) }, token)
  try {
    await logout(session.accessToken)
  } catch (error) {
    if (error.status !== 401) throw error
    const tokens = await rotate(session)
    if (tokens) await logout(tokens.accessToken)
  }
}

export async function request(method, path, { auth = true, ...options } = {}) {
  options.signal?.throwIfAborted()
  const session = auth ? readSession() : null
  try {
    return await transport(method, path, options, session?.accessToken)
  } catch (error) {
    if (!session || !invalidSession(error)) throw error
    options.signal?.throwIfAborted()
    if (error.code === 'ACCOUNT_BANNED') {
      await expireSession(session)
      throw error
    }
    const updated = await refreshSession(session)
    if (!updated || readSession()?.id !== updated.id) throw error
    options.signal?.throwIfAborted()
    try {
      return await transport(method, path, options, updated.accessToken)
    } catch (retryError) {
      if (invalidSession(retryError)) await expireSession(updated)
      throw retryError
    }
  }
}

export const get = (path, opts) => request('GET', path, opts)
export const post = (path, body, opts) => request('POST', path, { body, ...opts })
