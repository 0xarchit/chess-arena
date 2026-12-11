import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { reviewApi } from '../../api/task3.js'
import useTask3Resource from '../../hooks/useTask3Resource.js'
import ChessBoard from '../ChessBoard.jsx'
import { ErrorState, LoadingState } from '../States.jsx'

const stateLabels = {
  ACTIVE: 'Live', WAITING: 'Waiting', FINISHED: 'Finished', ABORTED: 'Aborted', VOIDED: 'Voided',
}

export default function ModerationGame({ id, reportedId, onVoid, sample }) {
  const load = useCallback((opts) => reviewApi.snapshot(id, opts), [id])
  const { data, loading, refreshing, error, refresh } = useTask3Resource(load, !sample)
  const game = sample ?? data

  if (!sample && loading) return <LoadingState label="Loading game evidence…" />
  if (!sample && error) return <ErrorState title="Game evidence unavailable" message={error} onRetry={refresh} />

  const complete = game.status === 'FINISHED'
  const current = game.status === 'ACTIVE' || game.status === 'WAITING'

  return (
    <div className="task3-evidence">
      <div className="task3-evidence-players">
        {[['w', game.white], ['b', game.black]].map(([colour, player]) => (
          <div key={colour}>
            <span className={`sq sq-${colour}`} aria-hidden="true" />
            <strong>{player.username}</strong>
            {player.id === reportedId && <span className="task3-grade" data-grade="OPEN">Reported</span>}
          </div>
        ))}
      </div>
      <dl className="task3-evidence-facts">
        <div><dt>Status</dt><dd>{stateLabels[game.status] ?? game.status}</dd></div>
        <div><dt>Time control</dt><dd>{game.timeControl?.label ?? '—'}</dd></div>
        <div><dt>Moves</dt><dd>{game.moveNo ?? game.moves?.length ?? '—'}</dd></div>
        <div><dt>Result</dt><dd>{game.result && game.result !== '*' ? game.result : '—'}</dd></div>
      </dl>
      {!sample && current && !game.visibility?.public && game.fen && (
        <div className="task3-evidence-board">
          <ChessBoard fen={game.fen} readOnly animate={false} enableSounds={false} />
        </div>
      )}
      <div className="task3-actions">
        {!sample && (complete || game.status === 'VOIDED') && <Link className="btn" to={`/review/${id}`}>Open game review</Link>}
        {sample && <span className="task3-muted">{game.moves.map(move => move.san).join(' · ')}</span>}
        {current && game.visibility?.public && <Link className="btn" to={`/watch/${id}`}>Watch game</Link>}
        {complete && onVoid && <button type="button" className="btn danger" onClick={() => onVoid(id)}>Void finished game</button>}
        {!sample && <button type="button" className="btn ghost" onClick={refresh} disabled={refreshing}>
          Refresh game {refreshing && <LoadingState label="Refreshing game evidence…" inline />}
        </button>}
      </div>
    </div>
  )
}
