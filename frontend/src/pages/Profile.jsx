import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { usersApi, gamesApi } from '../api/endpoints.js'
import { EmptyState, ErrorState } from '../components/States.jsx'
import { SkeletonTable } from '../components/Skeleton.jsx'
import { useToast } from '../components/Toast.jsx'

const CATEGORIES = [
  { id: 'bullet', label: 'Bullet', tc: '1+0' },
  { id: 'blitz', label: 'Blitz', tc: '3+2' },
  { id: 'rapid', label: 'Rapid', tc: '10+0' },
]

function resultClass(r) {
  if (r === '1-0') return 'result-win'
  if (r === '0-1') return 'result-loss'
  return 'result-draw'
}

/** Tiny dependency-free SVG line chart for rating history. */
function RatingChart({ points, label }) {
  if (!points || points.length < 2) return null
  const w = 300
  const h = 120
  const vals = points.map((p) => p.rating)
  const min = Math.min(...vals) - 40
  const max = Math.max(...vals) + 40
  const x = (i) => (i / (points.length - 1)) * (w - 20) + 10
  const y = (v) => h - ((v - min) / (max - min)) * (h - 20) - 10
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.rating)}`).join(' ')
  return (
    <div>
      <div style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginBottom: '0.3rem' }}>
        {label} · latest {vals[vals.length - 1]}
      </div>
      <svg className="rating-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${label} rating history`}>
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.rating)} r="2.5" fill="var(--accent)" />
        ))}
      </svg>
    </div>
  )
}

export default function Profile() {
  const { username } = useParams()
  const toast = useToast()
  const [profile, setProfile] = useState(null)
  const [games, setGames] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('all')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [p, g] = await Promise.all([
        usersApi.profile(username),
        usersApi.games(username, { page, category: category === 'all' ? undefined : category }),
      ])
      setProfile(p)
      setGames(g.items)
      setTotalPages(g.totalPages)
    } catch (err) {
      setError(err.code === 'NOT_FOUND' ? `No player named "${username}".` : err.message)
    } finally {
      setLoading(false)
    }
  }, [username, page, category])

  useEffect(() => {
    load()
  }, [load])

  async function downloadPgn(gameId) {
    try {
      const { pgn, filename } = await gamesApi.pgn(gameId)
      const blob = new Blob([pgn], { type: 'application/x-chess-pgn' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Downloaded ${filename}.`)
    } catch (err) {
      toast.error(err.message || 'PGN download failed.')
    }
  }

  if (loading || error || !profile) {
    if (loading) return <SkeletonTable rows={6} cols={7} />
    if (error) {
      return (
        <div className="page-center">
          <ErrorState title="Profile unavailable" message={error} onRetry={load} />
        </div>
      )
    }
    return null
  }

  const stats = profile.stats
  const total = stats.wins + stats.losses + stats.draws
  const wPct = total ? (stats.wins / total) * 100 : 0
  const lPct = total ? (stats.losses / total) * 100 : 0
  const dPct = total ? (stats.draws / total) * 100 : 0

  return (
    <div>
      <div className="profile-header">
        <span className="avatar lg" aria-hidden="true">
          {profile.username[0].toUpperCase()}
        </span>
        <div>
          <h1 className="page-title" style={{ marginBottom: 0 }}>
            {profile.username}
          </h1>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--text-dim)', fontSize: '0.9rem' }}>
            {total} games against players · joined the arena
          </p>
        </div>
      </div>

      <div className="profile-grid">
        {CATEGORIES.map((c) => (
          <div key={c.id} className="card stat-card">
            <div className="label">{c.label}</div>
            <div className="value">{profile.ratings[c.id]}</div>
            <div className="sub">{c.tc}</div>
          </div>
        ))}
        <div className="card stat-card">
          <div className="label">vs AI</div>
          <div className="value" style={{ fontSize: '1.1rem' }}>
            {stats.ai.wins}W / {stats.ai.losses}L / {stats.ai.draws}D
          </div>
          <div className="sub">unrated</div>
        </div>
        <div className="card stat-card">
          <div className="label">Player record</div>
          <div className="value" style={{ fontSize: '1.1rem' }}>
            {stats.wins}W / {stats.losses}L / {stats.draws}D
          </div>
          <div className="wld" aria-hidden="true">
            <span className="w" style={{ width: `${wPct}%` }} />
            <span className="l" style={{ width: `${lPct}%` }} />
            <span className="d" style={{ width: `${dPct}%` }} />
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Rating history</h2>
        <div className="profile-grid" style={{ margin: 0 }}>
          {(profile.ratingHistory || []).map((h) => (
            <RatingChart key={h.category} points={h.points} label={h.category} />
          ))}
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Recent games</h2>
          <div className="tabs" style={{ margin: 0 }}>
            <button
              className={`tab ${category === 'all' ? 'active' : ''}`}
              onClick={() => { setCategory('all'); setPage(1) }}
              type="button"
            >
              All
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                className={`tab ${category === c.id ? 'active' : ''}`}
                onClick={() => { setCategory(c.id); setPage(1) }}
                type="button"
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {games.length === 0 ? (
          <EmptyState title="No games in this category yet" hint="Finished games appear here." />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Result</th>
                  <th>Opponent</th>
                  <th>Time</th>
                  <th>Moves</th>
                  <th>Rated</th>
                  <th>End</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {games.map((g) => {
                  const isWhite = g.white === profile.username
                  const opp = isWhite ? g.black : g.white
                  const won = (g.result === '1-0' && isWhite) || (g.result === '0-1' && !isWhite)
                  const drew = g.result === '1/2-1/2'
                  return (
                    <tr key={g.id}>
                      <td>
                        <span className={won ? 'result-win' : drew || !g.result || g.result === '*' ? 'result-draw' : 'result-loss'}>
                          {g.status === 'VOIDED' ? 'Voided' : g.status === 'ABORTED' ? 'Aborted' : won ? 'Win' : drew ? 'Draw' : 'Loss'}
                        </span>
                      </td>
                      <td>
                        {g.mode === 'AI' ? opp : <Link to={`/u/${opp}`}>{opp}</Link>}
                      </td>
                      <td>{g.timeControl}</td>
                      <td>{g.moves ?? '—'}</td>
                      <td>{g.rated ? 'Rated' : 'Casual'}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>{g.endReason}</td>
                      <td>
                        {g.status !== 'ABORTED' && <><Link to={`/review/${g.id}`}>Review</Link>{' · '}</>}
                        <a
                          href="#"
                          onClick={(e) => { e.preventDefault(); downloadPgn(g.id) }}
                          aria-label={`Download PGN of game vs ${opp}`}
                        >
                          PGN
                        </a>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="pager">
          <button className="btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} type="button">
            ← Prev
          </button>
          <span className="info">Page {page} of {totalPages}</span>
          <button className="btn" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} type="button">
            Next →
          </button>
        </div>
      </div>
    </div>
  )
}
