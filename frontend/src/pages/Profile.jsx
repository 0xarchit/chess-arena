import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Activity, Download, Sparkles, Timer, Trophy, Zap } from 'lucide-react'
import { usersApi, gamesApi } from '../api/endpoints.js'
import { useSession } from '../auth/SessionContext.jsx'
import { PlayerAvatar } from '../components/ArenaIdentity.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx'
import { useToast } from '../components/Toast.jsx'
import useTask3Resource from '../hooks/useTask3Resource.js'
import '../styles/career.css'

const CATEGORIES = [
  { id: 'bullet', label: 'Bullet', icon: Zap },
  { id: 'blitz', label: 'Blitz', icon: Trophy },
  { id: 'rapid', label: 'Rapid', icon: Timer },
]

function RecordRing({ stats, total }) {
  const results = [
    { label: 'Wins', value: stats.wins, color: 'var(--ok)', start: 0 },
    { label: 'Draws', value: stats.draws, color: 'var(--accent)', start: stats.wins },
    { label: 'Losses', value: stats.losses, color: 'var(--danger)', start: stats.wins + stats.draws },
  ]
  return (
    <div className="career-record">
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="17" fill="none" stroke="var(--border)" strokeWidth="3" />
        {total > 0 && results.filter((entry) => entry.value).map(({ label, value, color, start }) => (
          <circle key={label} cx="22" cy="22" r="17" fill="none" stroke={color} strokeWidth="3"
            pathLength="100" strokeDasharray={`${value / total * 100} 100`}
            strokeDashoffset={-start / total * 100} transform="rotate(-90 22 22)" />
        ))}
        <text x="22" y="23" textAnchor="middle" dominantBaseline="middle">{total}</text>
      </svg>
      <dl>{results.map(({ label, value, color }) => (
        <div key={label}><dt><i style={{ backgroundColor: color }} />{label}</dt><dd>{value}</dd></div>
      ))}</dl>
    </div>
  )
}

/** Tiny dependency-free SVG line chart for rating history. */
function RatingChart({ points, label }) {
  if (!points || points.length < 2) return <p className="career-chart-empty">Play rated {label.toLowerCase()} games to see your rating trend.</p>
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
          <circle key={i} cx={x(i)} cy={y(p.rating)} r="3" fill="var(--accent)"><title>{p.rating} rating</title></circle>
        ))}
      </svg>
    </div>
  )
}

export default function Profile() {
  const { username } = useParams()
  const { user } = useSession()
  return <PlayerProfile key={`${username}:${user?.id ?? ''}`} username={username} viewerId={user?.id} />
}

function PlayerProfile({ username, viewerId }) {
  const toast = useToast()
  const [category, setCategory] = useState('all')
  const [page, setPage] = useState(1)
  const loadProfile = useCallback(opts => usersApi.profile(username, opts), [username])
  const loadGames = useCallback(opts => usersApi.games(username, {
    ...opts, page, category: category === 'all' ? undefined : category,
  }), [username, page, category])
  const profileResource = useTask3Resource(loadProfile)
  const historyResource = useTask3Resource(loadGames)
  const profile = profileResource.data
  const games = historyResource.data?.items ?? []
  const totalPages = historyResource.data?.totalPages ?? 1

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

  if (profileResource.error) return <div className="page-center">
    <ErrorState title="Profile unavailable" message={profileResource.error} onRetry={profileResource.refresh} />
  </div>
  if (!profile) return <LoadingState label="Loading player profile…" />

  const stats = profile.stats
  const total = stats.wins + stats.losses + stats.draws
  const history = profile.ratingHistory ?? []

  return (
    <div className="career-page">
      <header className="career-profile-hero">
        <PlayerAvatar name={profile.username} size="large" />
        <div>
          <h1>{profile.username}</h1>
          <p>{total} games against players</p>
        </div>
      </header>

      <div className="career-rating-strip" aria-label="Arena ratings">
        {CATEGORIES.map(({ id, label, icon: Icon }) => (
          <div key={id}>
            <span><Icon aria-hidden="true" /> {label}</span>
            <strong className="career-rating">{profile.ratings[id]}</strong>
          </div>
        ))}
      </div>

      <div className="career-performance">
        <section className="career-panel">
          <h2>Player record</h2>
          <RecordRing stats={stats} total={total} />
          <p className="career-ai-line"><Sparkles aria-hidden="true" /> <strong>Vs AI</strong> {stats.ai.wins}W / {stats.ai.losses}L / {stats.ai.draws}D <small>Unrated</small></p>
        </section>
        <section className="career-panel">
          <h2><Activity aria-hidden="true" /> Rating history</h2>
          <div className="career-charts">
            {CATEGORIES.map(({ id, label }) => (
              <div key={id}><h3>{label}</h3><RatingChart points={history.find((series) => series.category === id)?.points} label={label} /></div>
            ))}
          </div>
        </section>
      </div>

      <section className="career-panel">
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

        {historyResource.loading && <LoadingState label="Loading game history…" />}
        {historyResource.error && <ErrorState title="Game history unavailable" message={historyResource.error} onRetry={historyResource.refresh} />}
        {historyResource.data && (games.length === 0 ? (
          <EmptyState title="No games in this category yet" hint="Finished games appear here." />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Result</th>
                  <th>Opponent</th>
                  <th>Time</th>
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
                  const ratingLabel = g.rated
                    ? (g.status === 'ABORTED' ? 'Unrated' : 'Rated')
                    : (g.mode === 'AI' ? 'Unrated AI' : 'Casual')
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
                      <td>{ratingLabel}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>{g.endReason}</td>
                      <td>
                        {g.status !== 'ABORTED' && <><Link to={`/review/${g.id}`}>Review</Link>{' · '}</>}
                        {g.status === 'ABORTED' && g.mode !== 'AI' && viewerId === profile.id && (
                          <><Link to={`/game/${g.id}`}>Game room</Link>{' · '}</>
                        )}
                        <button
                          className="btn ghost career-download" type="button"
                          onClick={() => downloadPgn(g.id)}
                          aria-label={`Download PGN of game vs ${opp}`}
                        >
                          <Download aria-hidden="true" /> PGN
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ))}

        {historyResource.data && <div className="pager">
          <button className="btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} type="button">
            ← Prev
          </button>
          <span className="info">Page {page} of {totalPages}</span>
          <button className="btn" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} type="button">
            Next →
          </button>
        </div>}
      </section>
    </div>
  )
}
