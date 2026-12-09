/**
 * SessionContext — shared auth state.
 * Task 1 will build full signup/login UI; this provider handles
 * token storage, the current user object, and exposes helpers
 * consumed by Task 2's Socket.IO client and protected routes.
 */
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../lib/api.js';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [token, setToken]   = useState(() => localStorage.getItem('ca_token') || null);
  const [user, setUser]     = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('ca_token'));

  // Restore user from token on mount
  useEffect(() => {
    if (!token) { setLoading(false); return; }
    api.get('/auth/me', token)
      .then(data => setUser(data.data))
      .catch(() => { clearSession(); })
      .finally(() => setLoading(false));
  }, [token]);

  const saveSession = useCallback((accessToken, userData) => {
    localStorage.setItem('ca_token', accessToken);
    setToken(accessToken);
    setUser(userData);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem('ca_token');
    setToken(null);
    setUser(null);
  }, []);

  return (
    <SessionContext.Provider value={{ token, user, loading, saveSession, clearSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
