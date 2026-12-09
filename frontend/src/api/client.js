/**
 * Shared REST client (PS 02 section 10 conventions).
 *
 * - Base URL comes from VITE_API_URL (no hard-coded URLs).
 * - Auth header: `Authorization: Bearer <accessToken>`.
 * - Success shape: { success: true, data, message? }
 * - Error shape:   { success: false, error: { code, message, details? } }
 *
 * When the backend is not reachable yet, the mock transport in
 * mockServer.js answers the same endpoints from local fixtures.
 */
import mockServer from './mockServer.js'

export const API_BASE = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '')
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

export class ApiError extends Error {
  constructor(code, message, status, details) {
    super(message)
    this.code = code
    this.status = status
    this.details = details
  }
}

export function getAccessToken() {
  return localStorage.getItem('ca.accessToken')
}

export function setAccessToken(token) {
  if (token) localStorage.setItem('ca.accessToken', token)
  else localStorage.removeItem('ca.accessToken')
}

export async function request(method, path, { body, auth = true, responseType, signal } = {}) {
  if (USE_MOCK) return mockServer(method, path, { body, auth })

  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(auth && getAccessToken()
          ? { Authorization: `Bearer ${getAccessToken()}` }
          : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('NETWORK_ERROR', 'Cannot reach the server. Check your connection.', 0)
  }

  if (res.ok && responseType === 'text') return res.text()
  let payload = null
  try {
    payload = await res.json()
  } catch {
    /* non-JSON body */
  }

  if (!res.ok || payload?.success === false) {
    const err = payload?.error
    // 401 from an authenticated call means the session expired.
    if (auth && (res.status === 401 || err?.code === 'ACCOUNT_BANNED')) {
      setAccessToken(null)
      window.dispatchEvent(new Event('arena:session-expired'))
    }
    throw new ApiError(
      err?.code || 'REQUEST_FAILED',
      err?.message || `Request failed (${res.status})`,
      res.status,
      err?.details,
    )
  }
  return payload?.data ?? payload
}

export const get = (path, opts) => request('GET', path, opts)
export const post = (path, body, opts) => request('POST', path, { body, ...opts })
