import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { gamesApi } from '../api/endpoints.js'
import { ErrorState } from '../components/States.jsx'
import LiveGames from '../components/LiveGames.jsx'
import ChallengeCard from '../components/ChallengeCard.jsx'
import { SkeletonTable } from '../components/Skeleton.jsx'
import useMatchQueue from '../hooks/useMatchQueue.js'
import { USE_MOCK } from '../api/client.js'

const TIME_CONTROLS = [
  { id: '1+0', base: 1, inc: 0, label: 'Bullet' },
  { id: '3+2', base: 3, inc: 2, label: 'Blitz' },
  { id: '5+0', base: 5, inc: 0, label: 'Blitz' },
  { id: '10+0', base: 10, inc: 0, label: 'Rapid' },
]

export default function Lobby() {
  const { user } = useSession()
  const queue = useMatchQueue()
  const { searching } = queue
  const [live, setLive] = useState(null) // { items, onlineCount }

  useEffect(() => {
    let cancelled = false
    const load = () => {
      gamesApi.live()
        .then((data) => !cancelled && setLive(data))
        .catch(() => !cancelled && setLive(current => current ?? { items: [], onlineCount: null }))
    }
    load()
    const timer = setInterval(load, 15000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [queue.ready])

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

      {queue.error && <ErrorState title="Queue unavailable" message={queue.error} />}

      {searching ? (
        <div className="card searching-box" style={{ marginTop: '1.25rem' }}>
          <div className="search-pulse" aria-hidden="true">
            <span className="pawn">♟</span>
          </div>
          <strong style={{ fontSize: '1.1rem' }}>
            Searching<span className="dots" /></strong> for a{' '}
            {searching} opponent
          <p style={{ color: 'var(--text-dim)', fontSize: '0.88rem' }}>Rating band widens every 10 seconds.</p>
          <button className="btn danger" onClick={queue.cancel} type="button">Cancel search</button>
          {queue.suggestion && <p><Link to="/ai">Play AI while you wait</Link></p>}
        </div>
      ) : (
        <>
          <div className="lobby-grid" style={{ marginTop: '1.25rem' }}>
            <div className="card">
              <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Quick pairing</h2>
              <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>
                {queue.ready ? 'Rated games against humans.' : USE_MOCK ? 'Live pairing requires the backend.' : 'Connecting to matchmaking…'}
              </p>
              <div className="pair-grid">
                {TIME_CONTROLS.map((tc) => (
                  <button
                    key={tc.id}
                    className="pair-btn"
                    onClick={() => queue.start(tc.id)}
                    disabled={!queue.ready}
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

          {/* P1: live games with watch links + online count */}
          <div className="card" style={{ marginTop: '1.1rem' }}>
            <div className="live-head">
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Live now</h2>
              {live === null && <span className="live-loading">loading…</span>}
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              {live === null ? (
                <SkeletonTable rows={2} cols={3} />
              ) : (
                <LiveGames live={live.items} onlineCount={live.onlineCount} />
              )}
            </div>
          </div>

          <div className="lobby-grid" style={{ marginTop: '1.1rem' }}>
            <ChallengeCard />
          </div>
        </>
      )}
    </div>
  )
}
