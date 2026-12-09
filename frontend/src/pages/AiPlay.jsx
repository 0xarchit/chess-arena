import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import { createLocalEngine } from 'online-chess-arena-localai'
import { aiApi } from '../api/task3.js'
import { useSession } from '../auth/SessionContext.jsx'
import ChessBoard from '../components/ChessBoard.jsx'
import PuzzlePractice from '../components/task3/PuzzlePractice.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx'
import '../styles/task3.css'

const INITIAL = new Chess().fen()
const CONTROLS = [
  ['1+0', 'Bullet'], ['3+2', 'Blitz'],
  ['5+0', 'Blitz'], ['10+0', 'Rapid'],
]
const COLOURS = [['w', 'White'], ['random', 'Random'], ['b', 'Black']]
const LEVELS = ['Beginner', 'Casual', 'Club', 'Intermediate', 'Advanced', 'Expert', 'Master', 'Maximum']
const LEVEL_INFO = [
  'Room to experiment with moves and learn which pieces to develop.',
  'Practise a clean opening against a more active opponent.',
  'Expect direct threats and simple tactics.',
  'Check for tactics before committing to a plan.',
  'Practise defending threats and converting small advantages.',
  'A demanding opponent for longer calculation practice.',
  'Look several moves ahead and expect accurate replies.',
  'The strongest setting available in the browser.',
]
const defaultSetup = { level: 4, colour: 'random', timeControl: '5+0' }
const opposite = (side) => side === 'w' ? 'b' : 'w'
const finished = (game) => game.status !== 'ACTIVE'
const labelColour = (side) => side === 'w' ? 'White' : 'Black'
const workerUrl = `${import.meta.env.BASE_URL}stockfish/stockfish.js`

function lastMove(move) {
  if (!move?.uci) return undefined
  return { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) }
}

function readSetup(playerId) {
  try {
    const saved = JSON.parse(localStorage.getItem(`arena:ai-setup:${playerId}`) ?? 'null')
    if (!saved) return defaultSetup
    return {
      level: Number.isInteger(saved.level) && LEVELS[saved.level - 1] ? saved.level : defaultSetup.level,
      colour: COLOURS.some(([value]) => saved.colour === value) ? saved.colour : defaultSetup.colour,
      timeControl: CONTROLS.some(([value]) => saved.timeControl === value) ? saved.timeControl : defaultSetup.timeControl,
    }
  } catch {
    return defaultSetup
  }
}

function Setup({ playerId, onStart }) {
  const [setup, setSetup] = useState(() => readSetup(playerId))
  const { level, colour, timeControl } = setup
  const choose = (field, value) => setSetup((current) => ({ ...current, [field]: value }))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(true)
  const starting = useRef(false)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(`arena:ai-setup:${playerId}`, JSON.stringify(setup))
    } catch {
      // Preferences are optional when the browser blocks storage.
    }
  }, [playerId, setup])

  async function start(event) {
    event.preventDefault()
    if (starting.current) return
    starting.current = true
    setPending(true)
    setError('')
    try {
      const game = await aiApi.create(setup)
      if (active.current) onStart(game.id)
    } catch (err) {
      if (active.current) setError(err.message)
    } finally {
      starting.current = false
      if (active.current) setPending(false)
    }
  }

  return (
    <div className="task3-arena task3-ai-setup">
      <form className="card task3-setup" onSubmit={start} aria-labelledby="ai-setup-title" aria-busy={pending}>
        <div className="task3-setup-heading">
          <h2 id="ai-setup-title">Game setup</h2>
          <span className="task3-grade">Unrated</span>
        </div>
        <div className="task3-field">
          <label htmlFor="ai-level">Stockfish level</label>
          <output className="task3-value" htmlFor="ai-level">{level} · {LEVELS[level - 1]}</output>
          <input className="task3-range" id="ai-level" type="range" min="1" max="8" value={level}
            aria-valuetext={`Level ${level}, ${LEVELS[level - 1]}`}
            aria-describedby="ai-level-help"
            onChange={(event) => choose('level', Number(event.target.value))} disabled={pending} />
          <div className="task3-range-labels" aria-hidden="true"><span>1</span><span>8</span></div>
          <p className="task3-muted task3-field-help" id="ai-level-help">{LEVEL_INFO[level - 1]}</p>
        </div>
        <fieldset className="task3-field" disabled={pending}>
          <legend>Play as</legend>
          <div className="task3-segments">
            {COLOURS.map(([value, label]) => (
              <label key={value}><input type="radio" name="ai-colour" value={value}
                checked={colour === value} onChange={() => choose('colour', value)} />
                <span>
                  {value !== 'random' && <i className={`sq sq-${value}`} aria-hidden="true" />}
                  {label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="task3-field" disabled={pending}>
          <legend>Time control</legend>
          <div className="task3-segments clocks">
            {CONTROLS.map(([value, label]) => (
              <label key={value}><input type="radio" name="ai-control" value={value}
                checked={timeControl === value} onChange={() => choose('timeControl', value)} />
                <span><strong>{value}</strong><small>{label}</small></span>
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="form-error">{error}</p>}
        <button className="btn primary block" disabled={pending} type="submit">
          {pending ? 'Starting…' : 'Start unrated game'}
        </button>
      </form>
      <figure className="task3-ai-preview">
        <div className="task3-board">
          <ChessBoard fen={INITIAL} orientation={colour === 'b' ? 'black' : 'white'} readOnly />
        </div>
        <figcaption className="task3-preview-caption">
          <span>{colour === 'random' ? 'Your side is chosen at the start' : `Playing as ${labelColour(colour)}`}</span>
          <strong>{timeControl}</strong>
        </figcaption>
      </figure>
    </div>
  )
}

function displayTime(ms) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function AiClock({ game, side }) {
  const [elapsed, setElapsed] = useState(0)
  const ticking = game.clockRunning && game.turn === side && !finished(game)
  useEffect(() => {
    setElapsed(0)
    if (!ticking) return
    const started = performance.now()
    const interval = window.setInterval(() => setElapsed(performance.now() - started), 200)
    return () => window.clearInterval(interval)
  }, [game.serverTs, ticking])

  const player = side === 'w' ? game.white : game.black
  const remaining = Math.max(0, game.clocks[side] - (ticking ? elapsed : 0))

  return (
    <div className={`task3-clock${ticking ? ' active' : ''}${remaining <= 10000 ? ' low' : ''}`}>
      <span><span className={`sq sq-${side}`} aria-hidden="true" />{player.username}</span>
      {ticking && <span className="task3-clock-turn">To move</span>}
      <time dateTime={`PT${Math.ceil(remaining / 1000)}S`} aria-label={`${labelColour(side)} time remaining`}>
        {displayTime(remaining)}
      </time>
    </div>
  )
}

function ActiveAiGame({ id, userId, onNewGame }) {
  const [game, setGame] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [problem, setProblem] = useState(null)
  const [thinking, setThinking] = useState(false)
  const [working, setWorking] = useState(false)
  const [confirmResign, setConfirmResign] = useState(false)
  const alive = useRef(true)
  const engine = useRef(null)
  const inFlight = useRef(false)

  const applySnapshot = useCallback((snapshot) => {
    if (!alive.current) return
    if (!snapshot || snapshot.mode !== 'AI' || ![snapshot.white.id, snapshot.black.id].includes(userId)) {
      throw new Error('This AI game is unavailable.')
    }
    setGame((current) => current && (
      snapshot.moveNo < current.moveNo ||
      (snapshot.moveNo === current.moveNo && snapshot.serverTs < current.serverTs)
    ) ? current : snapshot)
  }, [userId])

  const reload = useCallback(async () => {
    if (!alive.current) return
    setLoadError('')
    try {
      applySnapshot(await aiApi.snapshot(id))
      if (alive.current) setProblem(null)
    } catch (err) {
      if (alive.current) setLoadError(err.message)
    }
  }, [applySnapshot, id])

  useEffect(() => {
    alive.current = true
    engine.current = createLocalEngine({ workerUrl })
    void reload()
    return () => {
      alive.current = false
      engine.current.dispose()
      engine.current = null
    }
  }, [reload])

  const save = useCallback(async (submit) => {
    if (inFlight.current) return
    inFlight.current = true
    setWorking(true)
    try {
      applySnapshot(await submit())
    } catch (err) {
      if (alive.current) setProblem({ kind: 'save', message: err.message })
    } finally {
      inFlight.current = false
      if (alive.current) setWorking(false)
    }
  }, [applySnapshot])

  const side = game?.white.id === userId ? 'w' : 'b'
  useEffect(() => {
    if (!game || finished(game) || game.turn === side || problem || loadError || confirmResign) return
    const controller = new AbortController()
    setThinking(true)
    async function playEngineMove() {
      try {
        const { bestmove } = await engine.current.findMove(game.fen, {
          level: game.aiLevel, signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (!bestmove) {
          const latest = await aiApi.snapshot(id)
          if (controller.signal.aborted) return
          if (!finished(latest) && latest.moveNo === game.moveNo) {
            throw new Error('Stockfish found no move for the current position.')
          }
          applySnapshot(latest)
          return
        }
        await save(() => aiApi.move(id, { uci: bestmove, moveNo: game.moveNo + 1 }))
      } catch (err) {
        if (!controller.signal.aborted && alive.current) {
          setProblem({ kind: 'engine', message: err.message })
        }
      } finally {
        if (!controller.signal.aborted && alive.current) setThinking(false)
      }
    }
    void playEngineMove()
    return () => {
      controller.abort()
      if (alive.current) setThinking(false)
    }
  }, [applySnapshot, confirmResign, game, id, loadError, problem, save, side])

  const deadline = game?.deadlineAt
  const currentServerTime = game?.serverTs
  const running = game?.clockRunning && game.status === 'ACTIVE'
  useEffect(() => {
    if (!running || !deadline) return
    let stale = false
    let timer
    async function refreshAfterClock() {
      try {
        if (stale) return
        const latest = await aiApi.snapshot(id)
        if (stale) return
        if (finished(latest) || latest.deadlineAt !== deadline) applySnapshot(latest)
        else timer = window.setTimeout(refreshAfterClock, 500)
      } catch {
        if (!stale) timer = window.setTimeout(refreshAfterClock, 2500)
      }
    }
    timer = window.setTimeout(refreshAfterClock, Math.max(250, Date.parse(deadline) - currentServerTime + 300))
    return () => {
      stale = true
      window.clearTimeout(timer)
    }
  }, [applySnapshot, currentServerTime, deadline, id, running])

  if (loadError) {
    return <ErrorState
      message={loadError}
      onRetry={reload}
    />
  }
  if (!game) return <LoadingState label="Loading AI game…" />

  const ended = finished(game)
  const userTurn = game.turn === side
  const status = ended
    ? (game.result === '*' ? 'Game aborted' : game.result || 'Game complete')
    : working ? 'Saving move…' : thinking ? 'Stockfish is thinking…'
      : userTurn ? 'Your turn' : 'Stockfish to move'
  const canMove = !ended && userTurn && !working && !problem && !confirmResign

  return (
    <div className="task3-arena">
      <div className="task3-play-column">
        <AiClock game={game} side={opposite(side)} />
        <div className="task3-board">
          <ChessBoard fen={game.fen} orientation={side === 'w' ? 'white' : 'black'}
            lastMove={lastMove(game.moves.at(-1))} readOnly={!canMove} pendingMove={working}
            onMove={(uci, _san, promotion) => {
              if (!canMove) return
              void save(() => aiApi.move(id, { uci, promotion, moveNo: game.moveNo + 1 }))
            }} />
        </div>
        <AiClock game={game} side={side} />
      </div>
      <section className="card task3-side">
        <h2 aria-live="polite" aria-atomic="true">{status}</h2>
        <p className="task3-muted">
          {ended ? (game.reason ?? 'Unrated game').toLowerCase().replaceAll('_', ' ')
            : `Level ${game.aiLevel} · ${game.timeControl.label} · You play ${labelColour(side).toLowerCase()}`}
        </p>
        {thinking && <div className="task3-engine-progress" aria-label="Calculating on this device" />}
        {problem && (
          <div className="task3-notice" role="alert">
            <p>{problem.message}</p>
            <button type="button" className="btn" onClick={problem.kind === 'engine' ? () => setProblem(null) : reload}>
              {problem.kind === 'engine' ? 'Retry engine' : 'Reload position'}
            </button>
          </div>
        )}
        <div className="task3-move-log">
          <h3>Moves</h3>
          {game.moves.length === 0 ? <p className="task3-muted">The first move will appear here.</p> : (
            <ol className="task3-play-moves">
              {game.moves.filter((_, index) => index % 2 === 0).map((move, index) => (
                <li key={move.uci + index}>
                  <span className="task3-muted">{index + 1}.</span>
                  <strong>{move.san}</strong>
                  <strong>{game.moves[index * 2 + 1]?.san}</strong>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="task3-actions">
          {ended ? (
            <>
              {['FINISHED', 'VOIDED'].includes(game.status) &&
                <Link className="btn primary" to={`/review/${id}`}>Review game</Link>}
              <button type="button" className="btn" onClick={onNewGame}>New game</button>
            </>
          ) : confirmResign ? (
            <>
              <span>Resign this game?</span>
              <button type="button" className="btn danger" disabled={working} onClick={async () => {
                await save(() => aiApi.resign(id))
                if (alive.current) setConfirmResign(false)
              }}>Confirm resignation</button>
              <button type="button" className="btn" disabled={working} onClick={() => setConfirmResign(false)}>Keep playing</button>
            </>
          ) : <button type="button" className="btn ghost" disabled={working} onClick={() => setConfirmResign(true)}>Resign</button>}
        </div>
      </section>
    </div>
  )
}

export default function AiPlay() {
  const { user } = useSession()
  const [params, setParams] = useSearchParams()
  const gameId = params.get('game')
  const practice = !gameId && params.get('practice') === 'puzzles'
  if (!user) return <EmptyState title="Sign in to play" action={<Link className="btn primary" to="/login">Sign in</Link>} />
  if (user.role === 'ADMIN') return <EmptyState title="Player account required" hint="Sign in as a player to start an unrated game." />

  const playerId = user.id ?? user._id

  return (
    <div className="task3-page">
      <header className="task3-heading">
        <h1>{practice ? 'Practice positions' : 'Play Stockfish'}</h1>
        <p>{practice ? 'Find better moves from positions in your reviewed games.' : 'Practice against the browser engine in an unrated game.'}</p>
      </header>
      {!gameId && (
        <nav className="task3-section-nav" aria-label="Practice mode">
          <Link to="/ai" aria-current={practice ? undefined : 'page'}>Play Stockfish</Link>
          <Link to="/ai?practice=puzzles" aria-current={practice ? 'page' : undefined}>Practice positions</Link>
        </nav>
      )}
      {gameId ? <ActiveAiGame key={gameId} id={gameId} userId={playerId}
        onNewGame={() => setParams({}, { replace: true })} /> :
        practice ? <PuzzlePractice key={playerId} playerId={playerId} /> :
        <Setup key={playerId} playerId={playerId} onStart={(id) => setParams({ game: id })} />}
    </div>
  )
}
