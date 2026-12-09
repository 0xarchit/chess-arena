import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { gamesApi } from '../api/endpoints.js'
import { ErrorState } from '../components/States.jsx'

const TIME_CONTROLS = [
  { id: '1+0', base: 1, inc: 0, label: 'Bullet' },
  { id: '3+2', base: 3, inc: 2, label: 'Blitz' },
  { id: '5+0', base: 5, inc: 0, label: 'Blitz' },
  { id: '10+0', base: 10, inc: 0, label: 'Rapid' },
]

/**
 * Lobby (route `/`): quick pair, ratings, Play AI link, search/cancel states.
 *
 * Queue note for Frontend 2: `startSearch` is the seam that will switch from
 * this REST placeholder to `queue:join` over Socket.IO. Only the server-confirmed
 * `match:found` payload triggers navigation to `/game/:id`.
 */
export default function Lobby() {
  const { user } = useSession()
  const navigate = useNavigate()
  const [searching, setSearching] = useState(null) // timeControl id
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const cancelRef = useRef(false)

  useEffect(() => () => (cancelRef.current = true), [])

  async function startSearch(tc) {
    setError('')
    setResult(null)
    setSearching(tc.id)
    try {
      // TODO(Frontend 2): replace with socket.emit('queue:join', { timeControl, rated: true })
      // and wait for the 'match:found' event.
      const match = await gamesApi.match(tc.id)
      if (cancelRef.current) return
      setResult(match)
      // Server confirmed the match — only now do we navigate.
      setTimeout(() => {
        if (!cancelRef.current) navigate(`/game/${match.gameId}`)
      }, 900)
    } catch (err) {
      if (!cancelRef.current) setError(err.message || 'Matchmaking failed.')
      setSearching(null)
    }
  }

  function cancelSearch() {
    cancelRef.current = true
    // TODO(Frontend 2): socket.emit('queue:leave')
    setSearching(null)
    setResult(null)
    // allow future searches
    setTimeout(() => (cancelRef.current = false), 100)
  }

  return (
    <div>
      <div className="lobby-welcome">
        <h1>Play chess, {user.username}</h1>
        <div className="ratings-row">
          {['bullet', 'blitz', 'rapid'].map((c) => (
            <span key={c} className="rating-chip">
              {c} <strong>{user.ratings[c]}</strong>
            </span>
          ))}
        </div>
      </div>

      {error && <ErrorState title="Queue error" message={error} onRetry={() => setError('')} />}

      {searching ? (
        <div className="card searching-box">
          <div className="spinner" style={{ margin: '0 auto 0.75rem' }} aria-hidden="true" />
          <strong>
            Searching<span className="dots" /></strong> for a{' '}
            {searching} opponent
          {result && (
            <p style={{ marginTop: '0.75rem' }}>
              Match found vs <strong>{result.opponent.username}</strong> — entering
              the game…
            </p>
          )}
          {!result && (
            <>
              <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>
                Rating band widens every 10 seconds.
              </p>
              <button className="btn danger" onClick={cancelSearch} type="button">
                Cancel search
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="lobby-grid">
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Quick pairing</h2>
              <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>
                Rated games against humans.
              </p>
              <div className="pair-grid">
                {TIME_CONTROLS.map((tc) => (
                  <button
                    key={tc.id}
                    className="pair-btn"
                    onClick={() => startSearch(tc)}
                    type="button"
                  >
                    {tc.id}
                    <small>{tc.label}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="card">
              <h2 style={{ marginTop: 0 }}>Practice</h2>
              <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>
                Unrated games against the local AI engine.
              </p>
              <div className="lobby-secondary">
                <Link className="btn primary" to="/ai">
                  Play AI
                </Link>
                <Link className="btn" to="/leaderboard">
                  View leaderboard
                </Link>
              </div>
              <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem', marginTop: '1rem' }}>
                <Link to={`/u/${user.username}`}>Your profile and recent games</Link>
              </p>
            </div>
          </div>

          {/* P1 (live-games list + online count) renders here once the
              server exposes them via GET /games/live. */}
        </>
      )}
    </div>
  )
}
