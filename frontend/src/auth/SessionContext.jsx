import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { signOut } from '../api/client.js'
import { authApi } from '../api/endpoints.js'
import { readSession, subscribeSession, withSessionLock, writeSession } from './session.js'

const SessionContext = createContext(null)

async function saveLogin(tokens) {
  const id = crypto.getRandomValues(new Uint32Array(4)).join('-')
  await withSessionLock(() => writeSession({ ...tokens, id }))
  return tokens.user
}

export function SessionProvider({ children }) {
  const [session, setSession] = useState(readSession)
  const [restoring, setRestoring] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    const sync = () => setSession(readSession())
    const unsubscribe = subscribeSession(sync)
    sync()
    return unsubscribe
  }, [])

  useEffect(() => {
    const initial = readSession()
    if (!initial) {
      setRestoring(false)
      return
    }
    const controller = new AbortController()
    authApi
      .me(controller.signal)
      .then(user => withSessionLock(() => {
        const current = readSession()
        if (!controller.signal.aborted && current?.id === initial.id) writeSession({ ...current, user })
      }))
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setRestoring(false)
      })
    return () => controller.abort()
  }, [])

  const login = useCallback(async (email, password, role) => saveLogin(await authApi.login(email, password, role)), [])
  const loginDemo = useCallback(async (account) => saveLogin(await authApi.demo(account)), [])
  const signup = useCallback(async (username, email, password) => saveLogin(await authApi.register(username, email, password)), [])
  const logout = useCallback(async () => {
    await signOut()
    navigate('/login', { replace: true })
  }, [navigate])

  const value = {
    user: session?.user ?? null,
    accessToken: session?.accessToken ?? null,
    restoring,
    login,
    loginDemo,
    signup,
    logout,
  }
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  return ctx
}
