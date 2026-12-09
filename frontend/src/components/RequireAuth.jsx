import { Navigate, useLocation } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { LoadingState } from './States.jsx'

/** Protects player routes; remembers where the user was heading. */
export default function RequireAuth({ children, signInPath = '/login' }) {
  const { user, restoring } = useSession()
  const location = useLocation()

  if (restoring) return <LoadingState label="Restoring session…" />
  if (!user) return <Navigate to={signInPath} replace state={{ from: location.pathname + location.search + location.hash }} />
  return children
}
