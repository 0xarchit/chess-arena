import { useEffect, useState } from 'react'
import { Hourglass, Swords } from 'lucide-react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { challengesApi } from '../api/endpoints.js'
import { LoadingState, ErrorState } from '../components/States.jsx'
import { useToast } from '../components/Toast.jsx'
import { useSession } from '../auth/SessionContext.jsx'
import '../styles/career.css'

/**
 * Invitation acceptance page (`/join/:token`). Handles the expired-link
 * contract: a 410 CHALLENGE_EXPIRED from the server shows a friendly state.
 */
export default function JoinChallenge() {
  const { token } = useParams()
  const { user, restoring } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const [state, setState] = useState({ status: 'loading' })
  const [attempt, retry] = useState(0)
  const userId = user?.id

  useEffect(() => {
    if (restoring) return
    if (!userId) {
      setState({ status: 'needAuth' })
      return
    }
    let cancelled = false
    challengesApi
      .accept(token)
      .then((game) => {
        if (cancelled) return
        toast.success('Challenge accepted.')
        // The accepted game opens here (game room owned by Frontend 2).
        navigate(`/game/${game.gameId}`, { replace: true })
      })
      .catch((err) => {
        if (cancelled) return
        setState({
          status: err.code === 'CHALLENGE_EXPIRED' ? 'expired' : err.code === 'CHALLENGE_CLOSED' ? 'closed' : 'error',
          message: err.message,
        })
      })
    return () => {
      cancelled = true
    }
  }, [token, userId, restoring, navigate, toast, attempt])

  if (state.status === 'loading' || restoring) {
    return <LoadingState label="Checking your invitation…" />
  }

  if (state.status === 'needAuth') {
    return (
      <div className="career-panel join-card">
        <div className="join-icon"><Swords aria-hidden="true" /></div>
        <h1>Accept the challenge</h1>
        <p>Sign in to accept this invitation and start the game.</p>
        <Link className="btn primary" to="/login" state={{ from: `/join/${token}` }}>
          Continue to sign in
        </Link>
      </div>
    )
  }

  if (state.status === 'expired' || state.status === 'closed') {
    return (
      <div className="career-panel join-card">
        <div className="join-icon"><Hourglass aria-hidden="true" /></div>
        <h1>{state.status === 'expired' ? 'This invitation expired' : 'This invitation was closed'}</h1>
        <p>{state.status === 'expired' ? 'Challenge links are valid for 15 minutes. ' : ''}Ask your friend for a fresh invitation.</p>
        <Link className="btn" to="/">Back to the lobby</Link>
      </div>
    )
  }

  return (
    <div className="join-card-wrap">
      <ErrorState
        title="Couldn't accept the challenge"
        message={state.message}
        onRetry={() => { setState({ status: 'loading' }); retry(i => i + 1) }}
      />
      <Link className="btn" to="/">Back to the lobby</Link>
    </div>
  )
}
