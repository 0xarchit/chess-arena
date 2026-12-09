import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { authApi } from '../api/endpoints.js'
import {
  persistSession,
  clearSession,
  restoreSession,
  getSocketCredentials,
} from './session.js'

const SessionContext = createContext(null)

export function SessionProvider({ children }) {
  const [user, setUser] = useState(() => restoreSession())
  const [restoring, setRestoring] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const expire = () => {
      clearSession()
      setUser(null)
    }
    window.addEventListener('arena:session-expired', expire)
    return () => window.removeEventListener('arena:session-expired', expire)
  }, [])

  // Restore the signed-in user on reload; drop the session if the token is
  // rejected (expired / revoked).
  useEffect(() => {
    let cancelled = false
    const token = localStorage.getItem('ca.accessToken')
    if (!token) {
      setRestoring(false)
      return
    }
    authApi
      .me()
      .then((fresh) => {
        if (!cancelled) setUser(fresh)
      })
      .catch(() => {
        if (!cancelled) {
          clearSession()
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setRestoring(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const { user: u, accessToken } = await authApi.login(email, password)
    persistSession(u, accessToken)
    setUser(u)
    return u
  }, [])

  const signup = useCallback(async (username, email, password) => {
    const { user: u, accessToken } = await authApi.register(username, email, password)
    persistSession(u, accessToken)
    setUser(u)
    return u
  }, [])

  const logout = useCallback(() => {
    void authApi.logout().catch(() => {})
    clearSession()
    setUser(null)
    navigate('/login')
  }, [navigate])

  // Where to send the user after auth screens
  const redirectAfterAuth = location.state?.from || '/'

  const value = {
    user,
    restoring,
    login,
    signup,
    logout,
    getSocketCredentials, // handed to Frontend 2 for the Socket.IO handshake
  }
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  return ctx
}
