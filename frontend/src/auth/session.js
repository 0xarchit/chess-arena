const SESSION_KEY = 'ca.session'
const LEGACY_TOKEN = 'ca.accessToken'
const LEGACY_USER = 'ca.sessionUser'
const changeEvent = 'arena:session-change'
let pendingWrite = Promise.resolve()

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

export function readSession() {
  const session = readJson(SESSION_KEY)
  if (session?.id && session.accessToken) return session

  const accessToken = localStorage.getItem(LEGACY_TOKEN)
  return accessToken
    ? { id: accessToken, accessToken, user: readJson(LEGACY_USER)?.user ?? null }
    : null
}

export function writeSession(session) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  localStorage.removeItem(LEGACY_TOKEN)
  localStorage.removeItem(LEGACY_USER)
  if (!session) localStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event(changeEvent))
}

// The server rotates each refresh token once. Use the same lock for logout
// and login so a response cannot put credentials back after sign-out.
export function withSessionLock(action) {
  if (navigator.locks) return navigator.locks.request(SESSION_KEY, action)
  const result = pendingWrite.then(action)
  pendingWrite = result.catch(() => {})
  return result
}

export function subscribeSession(listener) {
  const onStorage = ({ key }) => {
    if ([null, SESSION_KEY, LEGACY_TOKEN, LEGACY_USER].includes(key)) listener()
  }
  window.addEventListener(changeEvent, listener)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(changeEvent, listener)
    window.removeEventListener('storage', onStorage)
  }
}
