import { useCallback, useState } from 'react'
import { ArrowUpRight, Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { gamesApi } from '../api/endpoints.js'
import useTask3Resource from '../hooks/useTask3Resource.js'
import { ErrorState, LoadingState } from './States.jsx'

export default function ActiveGames() {
  const [page, setPage] = useState(1)
  const load = useCallback(opts => gamesApi.active(page, opts), [page])
  const { data, error, loading, refreshing, refresh } = useTask3Resource(load)
  if (!loading && !error && !data?.total && page === 1) return null

  return (
    <section className="arena-lobby-section" aria-labelledby="active-games-title">
      <header className="arena-section-head">
        <h2 id="active-games-title"><Clock3 aria-hidden="true" /> Your active games</h2>
        <button className="btn ghost" type="button" onClick={refresh} disabled={loading || refreshing}>
          Refresh {refreshing && <LoadingState label="Refreshing active games…" inline />}
        </button>
      </header>
      {loading && <LoadingState label="Loading active games…" />}
      {error && <ErrorState title="Active games unavailable" message={error} onRetry={refresh} />}
      {data && (
        <>
          {data.items.length ? (
            <ul className="arena-live-list">
              {data.items.map(game => {
                const ai = game.mode === 'AI'
                const opponent = game.colour === 'w' ? game.black : game.white
                const label = ai ? `Stockfish · Level ${game.aiLevel}` : opponent.username
                return (
                  <li key={game.id} className="arena-live-game arena-active-game">
                    <div className="arena-live-details">
                      <strong>{label}</strong>
                      <span>{game.timeControl.label} · {game.rated ? 'Rated' : 'Unrated'}</span>
                    </div>
                    <Link className="btn ghost arena-icon-copy" to={ai ? `/ai?game=${game.id}` : `/game/${game.id}`} aria-label={`Resume game against ${label}`}>
                      Resume <ArrowUpRight aria-hidden="true" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : <p>No active games on this page.</p>}
          {(page > 1 || data.totalPages > 1) && (
            <div className="arena-page-actions">
              <button className="btn ghost" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <button className="btn ghost" type="button" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
