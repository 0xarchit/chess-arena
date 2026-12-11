import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { reviewApi } from '../api/task3.js'
import { createSocket } from '../api/realtime.js'
import { useSession } from '../auth/SessionContext.jsx'
import { pollWhileVisible } from '../hooks/visiblePolling.js'
import { latestVisibility } from '../hooks/useLiveRoom.js'
import ChessBoard from '../components/ChessBoard.jsx'
import { SpectatorSettings } from '../components/MatchTools.jsx'
import ReviewStudy, { mateChange, moveNumber, useVariation, VariationPanel } from '../components/task3/ReviewStudy.jsx'
import { StudyHeader, StudyIcon } from '../components/task3/StudyIdentity.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx'
import '../styles/task3.css'

const reviewable = (game) => ['FINISHED', 'VOIDED'].includes(game.status)
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const scoreNumber = (score) => score.mate != null ? Math.sign(score.mate) * 6 : clamp((score.cp ?? 0) / 100, -6, 6)
const critical = new Set(['Inaccuracy', 'Mistake', 'Blunder'])
const gradeIcon = { Best: 'check', Excellent: 'plus', Good: 'check', Inaccuracy: 'question', Mistake: 'alert', Blunder: 'cross' }
const playbackSpeeds = [
  [1400, 'Slow'], [800, 'Normal'], [400, 'Fast'],
]

function scoreLabel(score) {
  if (!score) return '—'
  if (score.mate != null) return score.mate === 0 ? 'Checkmate' : `${score.mate < 0 ? 'Black' : 'White'} mate in ${Math.abs(score.mate)}`
  const value = (score.cp ?? 0) / 100
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}`
}

function useReviewAnalysis(id, enabled, revision) {
  const [review, setReview] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!enabled) return
    let initial = true
    setReview(null)
    setError('')

    async function read(signal) {
      let readingStatus = false
      try {
        let result
        if (initial && revision > 0) {
          result = await reviewApi.startAnalysis(id, signal)
        } else {
          try {
            readingStatus = true
            result = await reviewApi.analysis(id, signal)
          } catch (error) {
            if (!initial || error.status !== 404 || signal.aborted) throw error
            readingStatus = false
            result = await reviewApi.startAnalysis(id, signal)
          }
        }
        if (signal.aborted) return
        initial = false
        setReview(result)
        return ['QUEUED', 'RUNNING'].includes(result.status)
      } catch (error) {
        if (readingStatus && error.retryAfterMs) return error.retryAfterMs
        if (!signal.aborted) setError(error.message)
        return false
      }
    }
    return pollWhileVisible(read, 1250)
  }, [enabled, id, revision])

  return { review, error }
}

function Graph({ evals, classifications, ply, onSelect }) {
  const width = 560
  const height = 136
  const margin = 12
  const lastPly = evals.at(-1).ply
  const x = (index) => margin + (width - 2 * margin) * index / Math.max(1, lastPly)
  const y = (score) => height / 2 - (height / 2 - margin) * scoreNumber(score) / 6
  const points = evals.map((score) => `${x(score.ply)},${y(score)}`).join(' ')
  const area = `${x(0)},${height / 2} ${points} ${x(lastPly)},${height / 2}`
  const selected = evals.find((score) => score.ply === ply)
  const blunders = new Set(classifications.filter(({ label }) => label === 'Blunder').map(({ ply: position }) => position))

  return (
    <section className="task3-chart">
      <header className="task3-panel-heading">
        <h2><StudyIcon name="analysis" size={17} /> Position evaluation</h2>
        <span className="task3-score" aria-live="polite">{scoreLabel(selected)}</span>
      </header>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          const ratio = ((event.clientX - box.left) / box.width * width - margin) / (width - 2 * margin)
          onSelect(clamp(Math.round(ratio * lastPly), 0, lastPly))
        }}>
        <line x1={margin} x2={width - margin} y1={y({ cp: 300 })} y2={y({ cp: 300 })} className="task3-chart-guide" />
        <line x1={margin} x2={width - margin} y1={y({ cp: -300 })} y2={y({ cp: -300 })} className="task3-chart-guide" />
        <polygon points={area} className="task3-chart-area" />
        <line x1={margin} x2={width - margin} y1={height / 2} y2={height / 2} className="task3-chart-baseline" />
        <line x1={x(ply)} x2={x(ply)} y1={margin} y2={height - margin} className="task3-chart-cursor" />
        <polyline points={points} vectorEffect="non-scaling-stroke" className="task3-chart-line" />
        {evals.filter(({ ply: position }) => blunders.has(position)).map((score) => (
          <circle key={score.ply} className="task3-chart-blunder" cx={x(score.ply)} cy={y(score)} r="3.5" />
        ))}
        {selected && <circle cx={x(ply)} cy={y(selected)} r="4" className="task3-chart-point" />}
      </svg>
      <label className="task3-chart-slider">
        <span>White advantage above centre · Black below</span>
        <input className="task3-range" type="range" min="0" max={lastPly || 1} value={ply}
          aria-label="Evaluation position" aria-valuetext={`Position ${ply} of ${lastPly}`}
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

function MoveList({ moves, evaluations, ply, onSelect, filter, setFilter }) {
  if (!moves.length) return <p className="task3-muted">This game ended before a move was played.</p>
  const entries = moves.map((move, index) => ({ move, number: index + 1, grade: evaluations?.[index]?.label }))
  const visible = entries.filter(({ grade, move }) => {
    if (filter === 'critical') return critical.has(grade)
    if (filter === 'w' || filter === 'b') return move.by === filter
    return true
  })

  return (
    <div className="task3-move-browser">
      <div className="task3-move-filter">
        <label htmlFor="review-move-filter">Show</label>
        <select id="review-move-filter" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all">All moves</option>
          <option value="w">White moves</option>
          <option value="b">Black moves</option>
          <option value="critical" disabled={!evaluations}>Inaccuracies and mistakes</option>
        </select>
      </div>
      {visible.length === 0 && <p className="task3-muted">No moves match this filter.</p>}
      {visible.length > 0 && (
        <ol className="task3-review-moves" aria-label="Game notation">
          {visible.map(({ move, number, grade }) => (
          <li key={number}>
            <button type="button" aria-current={ply === number ? 'step' : undefined} onClick={() => onSelect(number)}>
              <span className="task3-muted">{moveNumber(number)}</span>
              <strong>{move.san}</strong>
              {grade && <span className="task3-grade" data-grade={grade}>
                {gradeIcon[grade] && <StudyIcon name={gradeIcon[grade]} size={13} />}{grade}
              </span>}
            </button>
          </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function Explain({ ply, move, explanation, onExplain, steps, variation, onVariation, leaveVariation }) {
  if (!move) return <p className="task3-muted">Select a move to explain it.</p>
  const answer = explanation?.data
  const facts = answer?.facts
  const mate = mateChange(facts?.evalBefore, facts?.evalAfter)
  const context = facts?.best && facts.best !== move.san ? ` Stockfish preferred ${facts.best}.` : ''

  return (
    <div className="task3-explanation">
      <header className="task3-panel-heading">
        <h3><StudyIcon name="idea" size={18} /> Coach · {move.san}</h3>
        <button type="button" className="btn" onClick={onExplain} disabled={explanation?.loading}>
          {explanation?.error ? 'Retry explanation' : 'Explain this move'}
          {explanation?.loading && <LoadingState label="Explaining this move…" inline />}
        </button>
      </header>
      {explanation?.error && <p className="form-error" role="alert">{explanation.error}</p>}
      {answer && (
        <div role="status" className="task3-coach-answer">
          <p>{answer.source === 'engine' && mate ? `${mate} after ${move.san}.${context}` : answer.explanation}</p>
          {facts?.evalBefore && facts?.evalAfter && (
            <dl className="task3-coach-comparison">
              <div><dt>Before {move.san}</dt><dd>{scoreLabel(facts.evalBefore)}</dd></div>
              <div><dt>After {move.san}</dt><dd>{scoreLabel(facts.evalAfter)}</dd></div>
            </dl>
          )}
        </div>
      )}
      <VariationPanel steps={steps} position={variation} onSelect={onVariation} onClose={leaveVariation} />
      {!explanation && <p className="task3-muted">See why {move.san} works and what Stockfish recommends.</p>}
    </div>
  )
}

function ReviewBody({ id, initialPly }) {
  const { user, accessToken } = useSession()
  const [game, setGame] = useState(null)
  const [gameError, setGameError] = useState('')
  const [loadAttempt, retryGame] = useState(0)
  const [revision, retryAnalysis] = useState(0)
  const [playbackPly, setPly] = useState(initialPly)
  const [orientation, setOrientation] = useState('white')
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(800)
  const [filter, setFilter] = useState('all')
  const [variation, setVariation] = useState(null)
  const [share, setShare] = useState(null)
  const boardRegion = useRef(null)
  const [explanations, setExplanations] = useState({})
  const { review, error: analysisError } = useReviewAnalysis(id, Boolean(game && reviewable(game)), revision)
  const canSetVisibility = typeof game?.visibility?.optedIn === 'boolean'
  const limit = game?.moves.length ?? 0
  const ply = clamp(playbackPly, 0, limit)
  const played = game?.moves[ply - 1]
  const facts = explanations[ply]?.data?.facts
  const evalBefore = review?.evals?.find((score) => score.ply === ply - 1)
  const startFen = game?.moves[ply - 2]?.fen ?? game?.initialFen
  const cachedLine = useMemo(() => {
    if (!played || !evalBefore?.bestUci || !startFen) return null
    const moves = evalBefore.pv?.[0] === evalBefore.bestUci ? evalBefore.pv : [evalBefore.bestUci]
    return { fenBefore: startFen, pv: moves }
  }, [evalBefore, played, startFen])
  const variationSteps = useVariation(facts?.pv?.length ? facts : cachedLine)
  const alternate = variation === null ? null : variationSteps[variation]
  const mode = variation === null ? 'recorded' : `line:${ply}`
  const position = variation ?? ply
  const previous = useRef({ mode, position })
  const animatePosition = previous.current.mode === mode && Math.abs(previous.current.position - position) === 1
  useLayoutEffect(() => { previous.current = { mode, position } }, [mode, position])

  useEffect(() => {
    const controller = new AbortController()
    setGameError('')
    reviewApi.snapshot(id, { signal: controller.signal }).then(
      (result) => { if (!controller.signal.aborted) setGame(result) },
      (error) => { if (!controller.signal.aborted) setGameError(error.message) },
    )
    return () => controller.abort()
  }, [id, loadAttempt])

  function updateVisibility(visibility) {
    setGame(current => current && { ...current, visibility: latestVisibility(current.visibility, visibility) })
  }

  useEffect(() => {
    if (!canSetVisibility || !accessToken) return
    const socket = createSocket(accessToken)
    if (!socket) return
    const controller = new AbortController()
    socket.on('game:visibility', ({ gameId, ...visibility }) => {
      if (gameId === id) updateVisibility(visibility)
    })
    socket.on('connect', async () => {
      try {
        const { visibility } = await reviewApi.snapshot(id, { signal: controller.signal })
        if (!controller.signal.aborted) updateVisibility(visibility)
      } catch {
        // Keep the current review visible during a reconnect.
      }
    })
    socket.connect()
    return () => { controller.abort(); socket.disconnect() }
  }, [accessToken, canSetVisibility, id])

  useEffect(() => {
    function navigate(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      if (event.key === 'Escape' && variation !== null) {
        setVariation(null)
        return
      }
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      setPlaying(false)
      const next = (current, last) => event.key === 'Home' ? 0 : event.key === 'End' ? last :
        clamp(current + (event.key === 'ArrowLeft' ? -1 : 1), 0, last)
      if (variation !== null) {
        setVariation(next(variation, variationSteps.length - 1))
        return
      }
      setPly((current) => next(clamp(current, 0, limit), limit))
    }
    window.addEventListener('keydown', navigate)
    return () => window.removeEventListener('keydown', navigate)
  }, [limit, variation, variationSteps.length])

  useEffect(() => {
    if (!playing) return
    if (ply >= limit) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setPly(ply + 1), speed)
    return () => window.clearTimeout(timer)
  }, [limit, playing, ply, speed])

  function choose(position) {
    setPlaying(false)
    setVariation(null)
    setPly(clamp(position, 0, limit))
  }

  function chooseVariation(position) {
    setPlaying(false)
    setVariation(position)
  }

  function focusBoard() {
    boardRegion.current?.focus({ preventScroll: true })
    boardRegion.current?.scrollIntoView({ block: 'nearest' })
  }

  function jumpToMoment(position) {
    choose(position)
    focusBoard()
  }

  function jumpToVariation(position) {
    chooseVariation(position)
    focusBoard()
  }

  async function sharePosition() {
    const url = new URL(window.location.href)
    url.searchParams.set('ply', String(ply))
    try {
      await navigator.clipboard.writeText(url.href)
      setShare({ text: 'Position link copied.' })
    } catch {
      setShare({ text: 'Copy the link below to share this position.', url: url.href })
    }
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
  const fen = alternate?.fen ?? move?.fen ?? game.initialFen
  const highlight = move?.uci ? { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) } : undefined
  const ready = review?.status === 'READY'
  const selectedScore = ready ? review.evals.find((score) => score.ply === ply) : null
  const whiteAdvantage = selectedScore ? 50 + scoreNumber(selectedScore) / 6 * 50 : 50
  const advantage = orientation === 'white' ? whiteAdvantage : 100 - whiteAdvantage

  return (
    <div className="task3-page task3-review-workspace">
      <StudyHeader icon="analysis" title="Analysis room"
        context={`${game.white.username} vs ${game.black.username} · ${game.timeControl.label}`}>
        <div className="task3-match-record">
          <span>{game.status === 'VOIDED' ? 'Voided' : game.rated ? 'Rated' : 'Unrated'}</span>
          <strong>{game.result}</strong>
        </div>
      </StudyHeader>
      {canSetVisibility && <section className="card task3-side" aria-label="Spectator settings">
        <SpectatorSettings id={id} visibility={game.visibility} onChange={updateVisibility} />
      </section>}
      <div className="task3-arena task3-review-layout">
        <section className="task3-play-column task3-review-board-region" ref={boardRegion} tabIndex={-1}
          aria-label="Review board and position controls">
          {alternate && (
            <div className="task3-variation-banner">
              <span aria-live="polite">Engine line · {alternate.san ?? 'Before the move'}</span>
              <button type="button" className="btn ghost" onClick={() => setVariation(null)}>Return to game</button>
            </div>
          )}
          <div className={`task3-reviewed-position${alternate ? ' alternate' : ''}`}>
            {!alternate && (
              <div className="task3-eval-bar" data-side={orientation} title={scoreLabel(selectedScore)} role="img"
                aria-label={selectedScore ? `Position evaluation: ${scoreLabel(selectedScore)}` : 'Analysis unavailable'}>
                <div style={{ '--task3-advantage': `${advantage}%` }} />
              </div>
            )}
            <div className="task3-board">
              <ChessBoard fen={fen} orientation={orientation} readOnly lastMove={alternate ? alternate.highlight : highlight}
                animationKey={`${game.id}:${mode}`} animate={animatePosition} />
            </div>
          </div>
          {alternate ? (
            <div className="task3-replay-actions" aria-label="Engine line navigation">
              <button className="btn" type="button" disabled={variation === 0}
                onClick={() => chooseVariation(variation - 1)}>Previous line move</button>
              <span className="task3-score">{variation} / {variationSteps.length - 1}</span>
              <button className="btn" type="button" disabled={variation === variationSteps.length - 1}
                onClick={() => chooseVariation(variation + 1)}>Next line move</button>
            </div>
          ) : (
            <div className="task3-replay-actions" aria-label="Board navigation">
              <button className="btn" type="button" aria-label="First position" title="First position" disabled={ply === 0}
                onClick={() => choose(0)}><StudyIcon name="start" size={18} /></button>
              <button className="btn" type="button" aria-label="Previous move" title="Previous move" disabled={ply === 0}
                onClick={() => choose(ply - 1)}><StudyIcon name="previous" size={18} /></button>
              <button className="btn" type="button" disabled={limit === 0} aria-pressed={playing} onClick={() => {
                if (playing) return setPlaying(false)
                if (ply === limit) setPly(0)
                setPlaying(true)
              }} aria-label={playing ? 'Pause replay' : 'Play replay'} title={playing ? 'Pause replay' : 'Play replay'}>
                <StudyIcon name={playing ? 'pause' : 'play'} size={17} />
              </button>
              <button className="btn" type="button" aria-label="Next move" title="Next move" disabled={ply === limit}
                onClick={() => choose(ply + 1)}><StudyIcon name="chevron" size={18} /></button>
              <button className="btn" type="button" aria-label="Last position" title="Last position" disabled={ply === limit}
                onClick={() => choose(limit)}><StudyIcon name="end" size={18} /></button>
              <span className="task3-replay-count">{ply} / {limit}</span>
            </div>
          )}
          <div className="task3-review-tools">
            {!alternate && <label>
              Speed
              <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
                {playbackSpeeds.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>}
            <button className="btn ghost" type="button"
              onClick={() => setOrientation(orientation === 'white' ? 'black' : 'white')}>Flip board</button>
            {!alternate && game.visibility?.public && <button className="btn ghost" type="button" onClick={sharePosition}>Copy position link</button>}
          </div>
          {game.visibility?.public && share && <p className="task3-muted" role="status">{share.text}</p>}
          {game.visibility?.public && share?.url && (
            <input className="task3-share-link" aria-label="Position link" readOnly value={share.url}
              onFocus={(event) => event.target.select()} />
          )}
          {ready && review.evals.length > 0 && <Graph evals={review.evals}
            classifications={review.classifications} ply={ply} onSelect={choose} />}
        </section>
        <section className="card task3-side task3-review-panel">
          <header className="task3-panel-heading">
            <h2>Moves</h2>
            <span className="task3-score">{ply} / {limit}</span>
          </header>
          {ready && <Accuracy white={game.white} black={game.black} accuracy={review.accuracy} />}
          {ready && move && variationSteps[1] && (
            <div className="task3-played-comparison">
              <button type="button" className="btn" onClick={() => setVariation(null)}
                aria-pressed={variation === null}>
                <span>Played</span><strong>{move.san}</strong>
                {move.uci && <small>{move.uci.slice(0, 2)} → {move.uci.slice(2, 4)}</small>}
              </button>
              <button type="button" className="btn" onClick={() => jumpToVariation(1)}
                aria-pressed={variation !== null}>
                <span>Engine choice</span><strong>{variationSteps[1].san}</strong>
                <small>{variationSteps[1].highlight.from} → {variationSteps[1].highlight.to}</small>
              </button>
            </div>
          )}
          {!ready && (analysisError || review?.status === 'FAILED') && (
            <div className="task3-notice" role="alert">
              <p>{analysisError || 'Stockfish analysis failed.'}</p>
              <button type="button" className="btn" onClick={() => retryAnalysis((count) => count + 1)}>Retry analysis</button>
            </div>
          )}
          {!ready && !analysisError && review?.status !== 'FAILED' && (
            <div className="task3-progress">
              <LoadingState label={review?.status === 'RUNNING' ? 'Analysing game…' : 'Waiting for analysis…'} inline />
              <progress aria-label="Stockfish analysis progress" max="100" value={review?.progress ?? 0} />
            </div>
          )}
          <MoveList moves={game.moves} evaluations={ready ? review.classifications : null} ply={ply}
            onSelect={choose} filter={filter} setFilter={setFilter} />
          {ready && (
            <Explain ply={ply} move={move} explanation={explanations[ply]} onExplain={explain}
              steps={variationSteps} variation={variation} onVariation={jumpToVariation}
              leaveVariation={() => setVariation(null)} />
          )}
        </section>
      </div>
      {ready && <ReviewStudy gameId={id} selected={ply} onSelect={jumpToMoment}
        canPractice={user?.role === 'PLAYER'} evaluations={review.evals} />}
    </div>
  )
}

export default function GameReview() {
  const { user } = useSession()
  const { gameId: routeId } = useParams()
  const gameId = routeId.toLowerCase()
  const [params] = useSearchParams()
  const requestedPly = Number(params.get('ply'))
  const initialPly = Number.isSafeInteger(requestedPly) && requestedPly >= 0 ? requestedPly : 0
  return <ReviewBody key={`${gameId}:${initialPly}:${user?.id ?? ''}`} id={gameId} initialPly={initialPly} />
}
