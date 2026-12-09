import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { leaderboardApi } from '../api/endpoints.js'
import { FetchState, EmptyState } from '../components/States.jsx'
import { SkeletonTable } from '../components/Skeleton.jsx'

const CATEGORIES = ['bullet', 'blitz', 'rapid']

export default function Leaderboard() {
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
    <div>
      <h1 className="page-title">Leaderboard</h1>
      <div className="tabs" role="tablist" aria-label="Rating category">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={category === c}
            className={`tab ${category === c ? 'active' : ''}`}
            onClick={() => { setCategory(c); setPage(1) }}
            type="button"
          >
            {c[0].toUpperCase() + c.slice(1)}
          </button>
        ))}
      </div>

      <div className="card">
        <FetchState
          loading={loading}
          error={error}
          onRetry={load}
          skeleton={<SkeletonTable rows={8} cols={4} />}
          empty={data && data.items.length === 0 ? <EmptyState title="No players ranked yet" /> : null}
        >
          {data && (
            <>
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Player</th>
                      <th>{category} rating</th>
                      <th>W / L / D</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((u) => (
                      <tr key={u.id}>
                        <td>
                          {u.rank <= 3 ? (
                            <span className={`rank-${u.rank}`}>#{u.rank}</span>
                          ) : (
                            <span className="rank-num">#{u.rank}</span>
                          )}
                        </td>
                        <td>
                          <Link className="player-cell" to={`/u/${u.username}`}>
                            <span className="avatar" aria-hidden="true">
                              {u.username[0].toUpperCase()}
                            </span>
                            {u.username}
                          </Link>
                        </td>
                        <td className="mono" style={{ fontWeight: 700 }}>{u.ratings[category]}</td>
                        <td className="mono" style={{ color: 'var(--text-dim)' }}>
                          {u.stats.wins} / {u.stats.losses} / {u.stats.draws}
                        </td>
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
            </>
          )}
        </FetchState>
      </div>
    </div>
  )
}
