import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { createLocalEngine } from 'online-chess-arena-localai'
import { aiApi } from '../api/task3.js'
import { useSession } from '../auth/SessionContext.jsx'
import ChessBoard from '../components/ChessBoard.jsx'
import PuzzlePractice from '../components/task3/PuzzlePractice.jsx'
import { RivalPortrait, rivalProfiles, StudyHeader, StudyIcon } from '../components/task3/StudyIdentity.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx'
import { playChessSound } from '../hooks/chessSounds.js'
import '../styles/task3.css'

const CONTROLS = [
  ['1+0', 'Bullet'], ['3+2', 'Blitz'],
  ['5+0', 'Blitz'], ['10+0', 'Rapid'],
]
const COLOURS = [['w', 'White'], ['random', 'Random'], ['b', 'Black']]
const defaultSetup = { level: 4, colour: 'random', timeControl: '5+0' }
const opposite = (side) => side === 'w' ? 'b' : 'w'
const finished = (game) => game.status !== 'ACTIVE'
const labelColour = (side) => side === 'w' ? 'White' : 'Black'
const workerUrl = `${import.meta.env.BASE_URL}stockfish/${__STOCKFISH_VERSION__}/stockfish.js`
const reasons = {
  CHECKMATE: 'Checkmate',
  STALEMATE: 'Stalemate',
  REPETITION: 'Threefold repetition',
  FIFTY_MOVE: 'Fifty-move rule',
  INSUFFICIENT: 'Insufficient material',
  TIMEOUT: 'Time expired',
  ABORT: 'Game aborted',
  RESIGN: 'Resignation',
}

function lastMove(move) {
  if (!move?.uci) return undefined
  return { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) }
}

function readSetup(playerId) {
  try {
    const saved = JSON.parse(localStorage.getItem(`arena:ai-setup:${playerId}`) ?? 'null')
    if (!saved) return defaultSetup
    return {
      level: Number.isInteger(saved.level) && rivalProfiles[saved.level - 1] ? saved.level : defaultSetup.level,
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
  const rival = rivalProfiles[level - 1]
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
      if (active.current) {
        playChessSound('start')
        onStart(game.id)
      }
    } catch (err) {
      if (active.current) setError(err.message)
    } finally {
      starting.current = false
      if (active.current) setPending(false)
    }
  }

  return (
    <form className="task3-draft" onSubmit={start} aria-busy={pending}>
      <fieldset className="task3-field task3-rival-picker" disabled={pending}>
        <legend>Choose your opponent</legend>
        <div className="task3-rival-grid">
          {rivalProfiles.map(({ name, style }, index) => (
            <label className="task3-rival-option" key={name}>
              <input type="radio" name="ai-level" value={index + 1} checked={level === index + 1}
                onChange={() => choose('level', index + 1)} />
              <span className="task3-rival-tile">
                <RivalPortrait level={index + 1} />
                <span>
                  <strong>{name}</strong>
                  <small>Level {index + 1} · {style}</small>
                </span>
                <span className="task3-rival-check"><StudyIcon name="check" size={16} /></span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <aside className="task3-draft-config">
        <div className="task3-selected-rival">
          <RivalPortrait level={level} prominent />
          <div className="task3-selected-rival-copy">
            <span className="task3-grade">Stockfish · Level {level}</span>
            <h2>{rival.name}</h2>
            <p>{rival.hint}</p>
          </div>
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
        <button className="btn primary block task3-start-battle" disabled={pending} type="submit">
          Start battle {pending ? <LoadingState label="Starting AI game…" inline /> : <StudyIcon name="chevron" size={17} />}
        </button>
        <p className="task3-muted">This match is unrated.</p>
      </aside>
    </form>
  )
}

function displayTime(ms) {
  const safe = Math.max(0, ms)
  const seconds = safe < 10000 ? Math.floor(safe / 1000) : Math.ceil(safe / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}${safe < 10000 ? `.${Math.floor(safe / 100) % 10}` : ''}`
}

function AiClock({ game, side }) {
  const [elapsed, setElapsed] = useState(0)
  const ticking = game.clockRunning && game.turn === side && !finished(game)
  useEffect(() => {
    setElapsed(0)
    if (!ticking) return
    const started = performance.now()
    const interval = window.setInterval(() => setElapsed(performance.now() - started), 100)
    return () => window.clearInterval(interval)
  }, [game.serverTs, ticking])

  const player = side === 'w' ? game.white : game.black
  const remaining = Math.max(0, game.clocks[side] - (ticking ? elapsed : 0))
  const low = useRef(false)
  useEffect(() => {
    if (remaining >= 10000) low.current = false
    if (!ticking || remaining >= 10000 || remaining === 0 || low.current || player.id === 'AI') return
    low.current = true
    playChessSound('low')
  }, [player.id, remaining, ticking])

  return (
    <div className={`task3-clock${ticking ? ' active' : ''}${remaining < 10000 ? ' low' : ''}`}>
      <span className="task3-clock-identity">
        {player.id === 'AI' && <RivalPortrait level={game.aiLevel} />}
        <span><span className={`sq sq-${side}`} aria-hidden="true" />
          {player.id === 'AI' ? rivalProfiles[game.aiLevel - 1]?.name ?? player.username : player.username}
        </span>
      </span>
      {ticking && <span className="task3-clock-turn">To move</span>}
      <time dateTime={`PT${Math.ceil(remaining / 1000)}S`} aria-label={`${labelColour(side)} time remaining`}>
        {displayTime(remaining)}
      </time>
    </div>
  )
}

function BattleResult({ game, playerSide, onNewGame }) {
  const dialog = useRef(null)
  const won = (playerSide === 'w' && game.result === '1-0') || (playerSide === 'b' && game.result === '0-1')
  const verdict = game.status === 'ABORTED' ? 'Match aborted' :
    game.status === 'VOIDED' ? 'Match voided' :
    game.result === '½-½' || game.result === '1/2-1/2' ? 'Draw' : won ? 'Victory' : 'Defeat'

  useEffect(() => {
    const modal = dialog.current
    modal?.showModal()
    return () => modal?.close()
  }, [])

  return (
    <dialog ref={dialog} className="task3-confirm task3-battle-result" aria-labelledby="battle-outcome">
      <div className="task3-result-art">
        <RivalPortrait level={game.aiLevel} prominent />
        <span className="task3-grade">Unrated · {game.timeControl.label}</span>
      </div>
      <div className="task3-result-copy">
        <h2 id="battle-outcome">{verdict}</h2>
        <p>{reasons[game.reason] ?? 'Final position'} · {rivalProfiles[game.aiLevel - 1]?.name ?? 'Stockfish'}</p>
        <div className="task3-actions">
          {game.status !== 'ABORTED' && <Link className="btn primary" to={`/review/${game.id}`}>Review game</Link>}
          <button className="btn" type="button" onClick={onNewGame}>New game</button>
          <Link className="btn ghost" to="/">Return to arena</Link>
          <button className="btn ghost" type="button" onClick={() => dialog.current.close()}>View final board</button>
        </div>
      </div>
    </dialog>
  )
}

function ActiveAiGame({ id, userId, onNewGame }) {
  const [game, setGame] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [problem, setProblem] = useState(null)
  const [thinking, setThinking] = useState(false)
  const [working, setWorking] = useState(false)
  const [confirmResign, setConfirmResign] = useState(false)
  const [hint, setHint] = useState(null)
  const alive = useRef(true)
  const engine = useRef(null)
  const inFlight = useRef(false)
  const playedGame = useRef(false)
  const hintSearch = useRef(null)

  const cancelHint = useCallback(() => {
    hintSearch.current?.abort()
    hintSearch.current = null
    setHint(null)
  }, [])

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
      hintSearch.current?.abort()
      hintSearch.current = null
      engine.current.dispose()
      engine.current = null
    }
  }, [reload])

  const save = useCallback(async (submit) => {
    if (inFlight.current) return false
    cancelHint()
    inFlight.current = true
    setWorking(true)
    try {
      applySnapshot(await submit())
      return true
    } catch (err) {
      if (alive.current) setProblem({ kind: 'save', message: err.message })
      return false
    } finally {
      inFlight.current = false
      if (alive.current) setWorking(false)
    }
  }, [applySnapshot, cancelHint])

  useEffect(() => {
    if (!game) return
    if (!finished(game)) playedGame.current = true
    else if (playedGame.current) {
      playedGame.current = false
      playChessSound('end')
    }
  }, [game])

  const side = game?.white.id === userId ? 'w' : 'b'
  const positionKey = game?.status === 'ACTIVE' && game.turn === side ? game.fen : null

  useEffect(() => {
    cancelHint()
  }, [cancelHint, positionKey])

  async function requestHint() {
    if (!positionKey || game.rated || inFlight.current || hintSearch.current || !engine.current) return
    const controller = new AbortController()
    hintSearch.current = controller
    setHint({ position: positionKey, searching: true })
    try {
      const { bestmove } = await engine.current.findMove(positionKey, { level: 5, signal: controller.signal })
      if (hintSearch.current === controller) {
        setHint(bestmove ? {
          position: positionKey, from: bestmove.slice(0, 2), to: bestmove.slice(2, 4), promotion: bestmove[4],
        } : { position: positionKey, error: 'Stockfish found no suggestion for this position.' })
      }
    } catch {
      if (hintSearch.current === controller) setHint({ position: positionKey, error: 'Hint unavailable. Try again.' })
    } finally {
      if (hintSearch.current === controller) hintSearch.current = null
    }
  }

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
      } catch (error) {
        if (!stale) timer = window.setTimeout(refreshAfterClock, Math.max(2500, error.retryAfterMs ?? 0))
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
    : userTurn ? 'Your turn' : 'Stockfish to move'
  const canMove = !ended && userTurn && !working && !problem && !confirmResign
  const currentHint = hint?.position === positionKey ? hint : null

  return (
    <div className="task3-arena">
      <div className="task3-play-column">
        <AiClock game={game} side={opposite(side)} />
        <div className="task3-board">
          <ChessBoard fen={game.fen} orientation={side === 'w' ? 'white' : 'black'}
            optimistic enableSounds animationKey={game.id}
            lastMove={lastMove(game.moves.at(-1))} readOnly={!canMove} pendingMove={working}
            hintMove={currentHint?.from ? currentHint : null}
            onMove={(uci, _san, promotion) => canMove ?
              save(() => aiApi.move(id, { uci, promotion, moveNo: game.moveNo + 1 })) : false} />
        </div>
        <AiClock game={game} side={side} />
      </div>
      <section className="card task3-side task3-play-panel">
        <h2 aria-live="polite" aria-atomic="true">{status}</h2>
        <p className="task3-muted">
          {ended ? (game.reason ?? 'Unrated game').toLowerCase().replaceAll('_', ' ')
            : `Level ${game.aiLevel} · ${game.timeControl.label} · You play ${labelColour(side).toLowerCase()}`}
        </p>
        {(working || thinking) && <LoadingState label={working ? 'Saving move…' : 'Stockfish is thinking…'} inline />}
        {currentHint?.searching ? <LoadingState label="Finding a hint…" inline /> : currentHint && <p className="task3-muted" role="status">
          {currentHint.error ||
            `Suggested move: ${currentHint.from}–${currentHint.to}${currentHint.promotion ? `=${currentHint.promotion.toUpperCase()}` : ''}`}
        </p>}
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
          ) : <>
            {canMove && !game.rated && <button type="button" className="btn" disabled={currentHint?.searching}
              onClick={() => void requestHint()}>Hint</button>}
            <button type="button" className="btn ghost" disabled={working} onClick={() => {
              cancelHint()
              setConfirmResign(true)
            }}>Resign</button>
          </>}
        </div>
      </section>
      {ended && <BattleResult game={game} playerSide={side} onNewGame={onNewGame} />}
    </div>
  )
}

export default function AiPlay() {
  const { user } = useSession()
  const [params, setParams] = useSearchParams()
  const gameId = params.get('game')
  const practice = !gameId && params.get('practice') === 'puzzles'
  if (!user) return <EmptyState title="Sign in to play" action={<Link className="btn primary" to="/login">Sign in</Link>} />
  if (user.role !== 'PLAYER') return <EmptyState title="Player account required" hint="Sign in as a player to start an unrated game." />

  const playerId = user.id ?? user._id

  return (
    <div className="task3-page task3-ai-workspace">
      <StudyHeader icon={practice ? 'target' : 'opponent'} title={practice ? 'Practice positions' : 'Play vs AI'}
        context={practice ? 'Find better moves from positions in your reviewed games.' : 'Eight Stockfish opponents. Unrated games.'} />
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
