import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownRight, Award, Crown, Timer, Zap } from 'lucide-react'
import { leaderboardApi } from '../api/endpoints.js'
import { useSession } from '../auth/SessionContext.jsx'
import { PlayerAvatar } from '../components/ArenaIdentity.jsx'
import { FetchState, EmptyState } from '../components/States.jsx'
import { SkeletonTable } from '../components/Skeleton.jsx'
import '../styles/career.css'

const CATEGORIES = [{ id: 'bullet', icon: Zap }, { id: 'blitz', icon: Award }, { id: 'rapid', icon: Timer }]

function Podium({ items, category }) {
  const leaders = items.filter((player) => player.rank <= 3)
  if (!leaders.length) return null
  return (
    <ol className="career-podium" aria-label={`Top ${category} players`}>
      {leaders.map((player) => (
        <li key={player.id} data-rank={player.rank}>
          <Link to={`/u/${encodeURIComponent(player.username)}`}>
            <span className="career-medal"><Crown aria-hidden="true" /> #{player.rank}</span>
            <PlayerAvatar name={player.username} size="large" />
            <strong>{player.username}</strong>
            <span className="career-rating">{player.rating ?? player.ratings?.[category]}</span>
          </Link>
        </li>
      ))}
    </ol>
  )
}

export default function Leaderboard() {
  const { user } = useSession()
  const [category, setCategory] = useState('blitz')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await leaderboardApi.list(category, page))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [category, page])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="career-page">
      <header className="career-heading">
        <div><h1>Hall of Fame</h1><p>Official arena standings by time control.</p></div>
        <Link className="btn ghost arena-icon-copy" to="/">Play Arena <ArrowDownRight /></Link>
      </header>
      <div className="tabs career-tabs" role="group" aria-label="Rating category">
        {CATEGORIES.map(({ id: c, icon: Icon }) => (
          <button
            key={c}
            aria-pressed={category === c}
            className={`tab ${category === c ? 'active' : ''}`}
            onClick={() => { setCategory(c); setPage(1) }}
            type="button"
          >
            <Icon aria-hidden="true" /> {c[0].toUpperCase() + c.slice(1)}
          </button>
        ))}
      </div>

        <FetchState
          loading={loading}
          error={error}
          onRetry={load}
          skeleton={<SkeletonTable rows={8} cols={3} />}
          empty={data && data.items.length === 0 ? <EmptyState title="No players ranked yet" /> : null}
        >
          {data && (
            <>
              {data.page === 1 && <Podium items={data.items} category={category} />}
              <section className="career-panel" aria-label="Ranking table">
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Player</th>
                      <th>{category} rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((u) => (
                      <tr key={u.id} data-current-player={u.username === user?.username || undefined}>
                        <td>
                          {u.rank <= 3 ? (
                            <span className={`rank-${u.rank}`}>#{u.rank}</span>
                          ) : (
                            <span className="rank-num">#{u.rank}</span>
                          )}
                        </td>
                        <td>
                          <Link className="player-cell" to={`/u/${encodeURIComponent(u.username)}`}>
                            <PlayerAvatar name={u.username} />
                            <span>{u.username}{u.username === user?.username && <small className="career-you">You</small>}</span>
                          </Link>
                        </td>
                        <td className="mono" style={{ fontWeight: 700 }}>{u.rating ?? u.ratings?.[category]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pager">
                <button
                  className="btn"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  type="button"
                >
                  ← Prev
                </button>
                <span className="info">
                  Page {data.page} of {data.totalPages} · {data.total} players
                </span>
                <button
                  className="btn"
                  disabled={data.page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  type="button"
                >
                  Next →
                </button>
              </div>
              </section>
            </>
          )}
        </FetchState>
    </div>
  )
}
