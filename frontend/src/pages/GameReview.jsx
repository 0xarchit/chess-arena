import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { reviewApi } from '../api/task3.js'
import ChessBoard from '../components/ChessBoard.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx'
import '../styles/task3.css'

const reviewable = (game) => ['FINISHED', 'VOIDED'].includes(game.status)
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const scoreNumber = (score) => score.mate != null ? Math.sign(score.mate) * 6 : clamp((score.cp ?? 0) / 100, -6, 6)

function scoreLabel(score) {
  if (!score) return '—'
  if (score.mate != null) return `${score.mate < 0 ? 'Black' : 'White'} mate in ${Math.abs(score.mate)}`
  const value = (score.cp ?? 0) / 100
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}`
}

function useReviewAnalysis(id, enabled, revision) {
  const [review, setReview] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!enabled) return
    let disposed = false
    let timer
    setReview(null)
    setError('')

    async function read(initial) {
      try {
        let result
        if (initial && revision > 0) {
          result = await reviewApi.startAnalysis(id)
        } else {
          try {
            result = await reviewApi.analysis(id)
          } catch (error) {
            if (!initial || error.status !== 404 || disposed) throw error
            result = await reviewApi.startAnalysis(id)
          }
        }
        if (disposed) return
        setReview(result)
        if (['QUEUED', 'RUNNING'].includes(result.status)) {
          timer = window.setTimeout(() => void read(false), 1250)
        }
      } catch (error) {
        if (!disposed) setError(error.message)
      }
    }
    void read(true)
    return () => {
      disposed = true
      window.clearTimeout(timer)
    }
  }, [enabled, id, revision])

  return { review, error }
}

function Graph({ evals, ply, onSelect }) {
  const width = 560
  const height = 136
  const margin = 12
  const lastPly = evals.at(-1).ply
  const x = (index) => margin + (width - 2 * margin) * index / Math.max(1, lastPly)
  const y = (score) => height / 2 - (height / 2 - margin) * scoreNumber(score) / 6
  const points = evals.map((score) => `${x(score.ply)},${y(score)}`).join(' ')
  const selected = evals.find((score) => score.ply === ply)

  return (
    <section className="card task3-chart">
      <header className="task3-panel-heading">
        <h2>Evaluation</h2>
        <span className="task3-score" aria-live="polite">{scoreLabel(selected)}</span>
      </header>
      <div className="task3-chart-axis"><span>White advantage</span><span>Black advantage</span></div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          const ratio = ((event.clientX - box.left) / box.width * width - margin) / (width - 2 * margin)
          onSelect(clamp(Math.round(ratio * lastPly), 0, lastPly))
        }}>
        <line x1={margin} x2={width - margin} y1={height / 2} y2={height / 2} className="task3-chart-baseline" />
        <line x1={x(ply)} x2={x(ply)} y1={margin} y2={height - margin} className="task3-chart-cursor" />
        <polyline points={points} vectorEffect="non-scaling-stroke" className="task3-chart-line" />
        {selected && <circle cx={x(ply)} cy={y(selected)} r="4" className="task3-chart-point" />}
      </svg>
      <label className="task3-chart-slider">
        <span>Position {ply} / {lastPly}</span>
        <input className="task3-range" type="range" min="0" max={lastPly || 1} value={ply}
          onChange={(event) => onSelect(Number(event.target.value))} disabled={lastPly === 0} />
      </label>
    </section>
  )
}

function Accuracy({ white, black, accuracy }) {
  return (
    <div className="task3-accuracy" aria-label="Accuracy by side">
      {[[white, 'w'], [black, 'b']].map(([player, side]) => (
        <div key={side}>
          <span><span className={`sq sq-${side}`} aria-hidden="true" />{player.username}</span>
          <strong>{accuracy[side] == null ? '—' : `${accuracy[side].toFixed(1)}%`}</strong>
        </div>
      ))}
    </div>
  )
}

function MoveList({ moves, evaluations, ply, onSelect }) {
  if (!moves.length) return <p className="task3-muted">This game ended before a move was played.</p>
  return (
    <ol className="task3-review-moves">
      {moves.map((move, index) => {
        const number = index + 1
        const label = evaluations?.[index]?.label
        return (
          <li key={number}>
            <button type="button" aria-current={ply === number ? 'step' : undefined} onClick={() => onSelect(number)}>
              <span className="task3-muted">{Math.floor(index / 2) + 1}{index % 2 ? '…' : '.'}</span>
              <strong>{move.san}</strong>
              {label && <span className="task3-grade" data-grade={label}>{label}</span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function Explain({ ply, move, explanation, onExplain }) {
  if (!move) return <p className="task3-muted">Select a move to explain it.</p>

  return (
    <div className="task3-explanation">
      <header className="task3-panel-heading">
        <h3>Coach · {move.san}</h3>
        <button type="button" className="btn" onClick={onExplain} disabled={explanation?.loading}>
          {explanation?.loading ? 'Explaining…' : explanation?.error ? 'Retry explanation' : 'Explain this move'}
        </button>
      </header>
      {explanation?.error && <p className="form-error" role="alert">{explanation.error}</p>}
      {explanation?.data && (
        <div role="status">
          <p>{explanation.data.explanation}</p>
          {explanation.data.facts?.pv?.length > 0 && (
            <p className="task3-muted">Engine line <span className="mono">{explanation.data.facts.pv.slice(0, 6).join(' ')}</span></p>
          )}
        </div>
      )}
      {!explanation && <p className="task3-muted">See the engine’s reasoning for ply {ply}.</p>}
    </div>
  )
}

function ReviewBody({ id }) {
  const [game, setGame] = useState(null)
  const [gameError, setGameError] = useState('')
  const [loadAttempt, retryGame] = useState(0)
  const [revision, retryAnalysis] = useState(0)
  const [ply, setPly] = useState(0)
  const [orientation, setOrientation] = useState('white')
  const [playing, setPlaying] = useState(false)
  const [explanations, setExplanations] = useState({})
  const { review, error: analysisError } = useReviewAnalysis(id, Boolean(game && reviewable(game)), revision)
  const limit = game?.moves.length ?? 0

  useEffect(() => {
    let disposed = false
    setGameError('')
    reviewApi.snapshot(id).then(
      (result) => { if (!disposed) setGame(result) },
      (error) => { if (!disposed) setGameError(error.message) },
    )
    return () => { disposed = true }
  }, [id, loadAttempt])

  useEffect(() => {
    function navigate(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      event.preventDefault()
      setPlaying(false)
      setPly((current) => clamp(current + (event.key === 'ArrowLeft' ? -1 : 1), 0, limit))
    }
    window.addEventListener('keydown', navigate)
    return () => window.removeEventListener('keydown', navigate)
  }, [limit])

  useEffect(() => {
    if (!playing) return
    if (ply >= limit) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setPly(ply + 1), 800)
    return () => window.clearTimeout(timer)
  }, [limit, playing, ply])

  function choose(position) {
    setPlaying(false)
    setPly(clamp(position, 0, limit))
  }

  async function explain() {
    const at = ply
    setExplanations((entries) => ({ ...entries, [at]: { loading: true } }))
    try {
      const data = await reviewApi.explain(id, at)
      setExplanations((entries) => ({ ...entries, [at]: { data } }))
    } catch (error) {
      setExplanations((entries) => ({ ...entries, [at]: { error: error.message } }))
    }
  }

  if (gameError) return <ErrorState message={gameError} onRetry={() => retryGame((count) => count + 1)} />
  if (!game) return <LoadingState label="Loading the game…" />
  if (!reviewable(game)) {
    return <EmptyState title="Review unavailable" hint="A game review is available once the game has finished."
      action={<Link to="/" className="btn">Back to lobby</Link>} />
  }

  const move = game.moves[ply - 1]
  const fen = move?.fen ?? game.initialFen
  const highlight = move?.uci ? { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) } : undefined
  const ready = review?.status === 'READY'
  const selectedScore = ready ? review.evals.find((score) => score.ply === ply) : null
  const advantage = selectedScore ? 50 + scoreNumber(selectedScore) / 6 * 50 : 50

  return (
    <div className="task3-page">
      <header className="task3-heading">
        <h1>Game review</h1>
        <p>{game.white.username} vs {game.black.username} · {game.timeControl.label} · {game.status === 'VOIDED' ? 'Voided' : game.result}</p>
      </header>
      <div className="task3-arena">
        <div className="task3-play-column">
          <div className="task3-reviewed-position">
            <div className="task3-eval-bar" title={scoreLabel(selectedScore)} role="img"
              aria-label={selectedScore ? `Position evaluation: ${scoreLabel(selectedScore)}` : 'Analysis unavailable'}>
              <div style={{ height: `${advantage}%` }} />
            </div>
            <div className="task3-board">
              <ChessBoard fen={fen} orientation={orientation} readOnly lastMove={highlight} />
            </div>
          </div>
          <div className="task3-replay-actions" aria-label="Board navigation">
            <button className="btn" type="button" disabled={ply === 0} onClick={() => choose(0)}>Start</button>
            <button className="btn" type="button" disabled={ply === 0} onClick={() => choose(ply - 1)}>Previous</button>
            <button className="btn" type="button" disabled={limit === 0} aria-pressed={playing} onClick={() => {
              if (playing) return setPlaying(false)
              if (ply === limit) setPly(0)
              setPlaying(true)
            }}>{playing ? 'Pause' : 'Play'}</button>
            <button className="btn" type="button" disabled={ply === limit} onClick={() => choose(ply + 1)}>Next</button>
            <button className="btn" type="button" disabled={ply === limit} onClick={() => choose(limit)}>End</button>
            <button className="btn ghost" type="button"
              onClick={() => setOrientation(orientation === 'white' ? 'black' : 'white')}>Flip</button>
          </div>
          {ready && review.evals.length > 0 && <Graph evals={review.evals} ply={ply} onSelect={choose} />}
        </div>
        <section className="card task3-side">
          <header className="task3-panel-heading">
            <h2>Moves</h2>
            <span className="task3-score">{ply} / {limit}</span>
          </header>
          {ready && <Accuracy white={game.white} black={game.black} accuracy={review.accuracy} />}
          {!ready && (analysisError || review?.status === 'FAILED') && (
            <div className="task3-notice" role="alert">
              <p>{analysisError || 'Stockfish analysis failed.'}</p>
              <button type="button" className="btn" onClick={() => retryAnalysis((count) => count + 1)}>Retry analysis</button>
            </div>
          )}
          {!ready && !analysisError && review?.status !== 'FAILED' && (
            <div className="task3-progress" role="status">
              <span>{review?.status === 'RUNNING' ? 'Analysing game…' : 'Waiting for analysis…'}</span>
              <progress aria-label="Stockfish analysis progress" max="100" value={review?.progress ?? 0} />
            </div>
          )}
          <MoveList moves={game.moves} evaluations={ready ? review.classifications : null} ply={ply} onSelect={choose} />
          {ready && (
            <Explain ply={ply} move={move} explanation={explanations[ply]} onExplain={explain} />
          )}
        </section>
      </div>
    </div>
  )
}

export default function GameReview() {
  const { gameId } = useParams()
  return <ReviewBody key={gameId} id={gameId} />
}
