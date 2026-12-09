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
    setTimeout(() => (cancelRef.current = false), 100)
  }

  return (
    <div>
      <div className="lobby-hero">
        <span className="avatar lg" aria-hidden="true">
          {user.username[0].toUpperCase()}
        </span>
        <div className="lobby-welcome">
          <h1>Play chess, {user.username}</h1>
          <p>Pick a time control to find a rated opponent.</p>
        </div>
      </div>

      <div className="rating-cards">
        {['bullet', 'blitz', 'rapid'].map((c) => (
          <div key={c} className={`rating-card ${c}`}>
            <div className="cat">{c}</div>
            <div className="num">{user.ratings[c]}</div>
          </div>
        ))}
      </div>

      {error && <ErrorState title="Queue error" message={error} onRetry={() => setError('')} />}

      {searching ? (
        <div className="card searching-box" style={{ marginTop: '1.25rem' }}>
          <div className="search-pulse" aria-hidden="true">
            <span className="pawn">♟</span>
          </div>
          <strong style={{ fontSize: '1.1rem' }}>
            Searching<span className="dots" /></strong> for a{' '}
            {searching} opponent
          {result && (
            <p style={{ marginTop: '0.75rem' }}>
              Match found vs <strong>{result.opponent.username}</strong> ({result.opponent.rating})
              — entering the game…
            </p>
          )}
          {!result && (
            <>
              <p style={{ color: 'var(--text-dim)', fontSize: '0.88rem' }}>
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
          <div className="lobby-grid" style={{ marginTop: '1.25rem' }}>
            <div className="card">
              <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Quick pairing</h2>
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
              <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Practice</h2>
              <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>
                Unrated games against the local AI engine, at your pace.
              </p>
              <div className="lobby-secondary">
                <Link className="btn primary" to="/ai">
                  ♟ Play AI
                </Link>
                <Link className="btn ghost" to="/leaderboard">
                  Leaderboard
                </Link>
              </div>
              <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem', marginTop: '1rem' }}>
                <Link to={`/u/${user.username}`}>Your profile and recent games →</Link>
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
