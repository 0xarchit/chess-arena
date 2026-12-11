import { useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Chess } from 'chess.js'
import { reviewApi } from '../../api/task3.js'
import useTask3Resource from '../../hooks/useTask3Resource.js'
import { ErrorState, LoadingState } from '../States.jsx'

export function moveNumber(ply) {
  return `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '…'}`
}

export function mateChange(before, after) {
  if (after?.mate == null) return before?.mate == null ? null : 'Forced mate avoided'
  if (before?.mate == null) return 'Forced mate appears'
  if (Math.sign(before.mate) !== Math.sign(after.mate)) return 'Forced mate changes sides'
  return 'Forced mate remains'
}

export function useVariation(facts) {
  return useMemo(() => {
    if (!facts?.fenBefore || !facts.pv?.length) return []
    let board
    try {
      board = new Chess(facts.fenBefore)
    } catch {
      return []
    }
    const steps = [{ fen: board.fen() }]
    for (const san of facts.pv) {
      try {
        const move = board.move(san)
        steps.push({ fen: board.fen(), san: move.san, highlight: { from: move.from, to: move.to } })
      } catch {
        // The legal prefix is still useful when a stored engine line ends early.
        break
      }
    }
    return steps.length > 1 ? steps : []
  }, [facts])
}

export function VariationPanel({ steps, position, onSelect, onClose }) {
  if (!steps.length) return null
  return (
    <div className="task3-variation">
      <div className="task3-panel-heading">
        <h4>Engine line</h4>
        {position !== null && <button type="button" className="btn ghost" onClick={onClose}>Return to game</button>}
      </div>
      <ol className="task3-variation-line" aria-label="Suggested continuation">
        {steps.map((step, index) => (
          <li key={index}>
            <button
              className="btn"
              type="button"
              aria-current={position === index ? 'step' : undefined}
              onClick={() => onSelect(index)}
            >
              {step.san ?? 'Before move'}
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

export default function ReviewStudy({ gameId, selected, onSelect, canPractice, evaluations }) {
  const load = useCallback((opts) => reviewApi.summary(gameId, opts), [gameId])
  const { data, error, loading, refreshing, refresh } = useTask3Resource(load)
  const moments = data?.moments ?? []

  return (
    <section className="card task3-study" aria-labelledby="review-summary-title">
      <h2 id="review-summary-title">Key moments</h2>
      {loading && <LoadingState label="Loading the review summary…" />}
      {refreshing && <LoadingState label="Refreshing the review summary…" inline />}
      {error && <ErrorState title="Summary unavailable" message={error} onRetry={refresh} />}
      {!loading && !error && moments.length === 0 && (
        <p className="task3-muted">There were no recorded moves to summarise.</p>
      )}
      {moments.length > 0 && (
        <ol className="task3-moment-list">
          {moments.map((moment) => {
            const before = evaluations.find(({ ply }) => ply === moment.ply - 1)
            const after = evaluations.find(({ ply }) => ply === moment.ply)
            const change = mateChange(before, after) ?? `${Number(moment.loss ?? 0).toFixed(2)} pawns lost`
            return (
              <li key={moment.ply}>
                <button type="button" aria-current={selected === moment.ply ? 'step' : undefined}
                  onClick={() => onSelect(moment.ply)}>
                  <span className="task3-moment-san">
                    <span>{moveNumber(moment.ply)}</span>
                    <strong>{moment.played}</strong>
                  </span>
                  <span className="task3-grade" data-grade={moment.label}>{moment.label}</span>
                  <span className="task3-moment-loss">{change}</span>
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {data?.practice && (
        <div className="task3-study-footer">
          <p className="task3-muted">{data.practice}</p>
          {canPractice && <Link className="btn ghost" to="/ai?practice=puzzles">Practice my positions</Link>}
        </div>
      )}
    </section>
  )
}
