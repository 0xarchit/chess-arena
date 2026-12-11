import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chess } from 'chess.js'
import { puzzlesApi } from '../../api/task3.js'
import useTask3Resource from '../../hooks/useTask3Resource.js'
import ChessBoard from '../ChessBoard.jsx'
import { EmptyState, ErrorState, LoadingState } from '../States.jsx'
import { StudyIcon } from './StudyIdentity.jsx'

const puzzleKey = ({ gameId, ply }) => `${gameId}:${ply}`
const notation = (ply) => `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '…'}`

function readSolved(playerId) {
  try {
    const stored = JSON.parse(localStorage.getItem(`arena:puzzles:${playerId}`) ?? '[]')
    return new Set(Array.isArray(stored) ? stored : [])
  } catch {
    return new Set()
  }
}

function saveSolved(playerId, solved) {
  try {
    localStorage.setItem(`arena:puzzles:${playerId}`, JSON.stringify([...solved].slice(-100)))
  } catch {
    // Practice is still available when local storage is disabled.
  }
}

function PuzzleBoard({ puzzle, alreadySolved, onSolved, onNext, nextLabel }) {
  const [result, setResult] = useState(null)
  const attemptRequest = useRef(null)

  useEffect(() => () => attemptRequest.current?.abort(), [])

  async function attempt(uci) {
    if (attemptRequest.current || alreadySolved) return
    const controller = new AbortController()
    attemptRequest.current = controller
    setResult({ state: 'saving' })
    try {
      const response = await puzzlesApi.attempt(puzzle.gameId, puzzle.ply, uci, { signal: controller.signal })
      if (controller.signal.aborted) return
      if (response.correct) {
        const board = new Chess(puzzle.fen)
        const move = board.move(uci)
        setResult({ state: 'correct', fen: board.fen(), highlight: { from: move.from, to: move.to } })
        onSolved()
      } else setResult({ state: 'incorrect' })
    } catch (error) {
      if (!controller.signal.aborted) setResult({ state: 'error', message: error.message, uci })
    } finally {
      attemptRequest.current = null
    }
  }

  const saving = result?.state === 'saving'
  const solved = alreadySolved || result?.state === 'correct'

  return (
    <section className="task3-practice-position" aria-labelledby="practice-current-title">
      <header className="task3-practice-position-head">
        <div>
          <h2 id="practice-current-title">Find the best move</h2>
          <p className="task3-muted">
            {puzzle.colour === 'w' ? 'White' : 'Black'} to move · Position {notation(puzzle.ply)}
          </p>
        </div>
        <Link className="btn ghost task3-source-link" to={`/review/${puzzle.gameId}?ply=${puzzle.ply}`}>
          <StudyIcon name="analysis" size={16} /> Review source game
        </Link>
      </header>
      <div className="task3-board">
        <ChessBoard
          fen={result?.fen ?? puzzle.fen}
          orientation={puzzle.colour === 'w' ? 'white' : 'black'}
          lastMove={result?.highlight}
          enableSounds
          readOnly={solved || saving}
          onMove={attempt}
          pendingMove={saving}
        />
      </div>
      <div className="task3-practice-feedback" aria-live="polite" aria-atomic="true">
        {saving && <LoadingState label="Checking your move…" inline />}
        {solved && <p className="task3-positive"><StudyIcon name="check" size={18} /> Solved. You found the engine’s move.</p>}
        {result?.state === 'incorrect' && <p>Try another move from the same position.</p>}
        {result?.state === 'error' && (
          <div className="task3-notice">
            <p>{result.message}</p>
            <button className="btn" type="button" onClick={() => void attempt(result.uci)}>Retry check</button>
          </div>
        )}
        {!result && !solved && <p>Select a piece, then its destination to check your answer.</p>}
      </div>
      {onNext && (
        <button className={`btn ${solved ? 'primary' : 'ghost'}`} type="button" onClick={onNext} disabled={saving}>
          {nextLabel}
        </button>
      )}
    </section>
  )
}

export default function PuzzlePractice({ playerId }) {
  const { data, error, loading, refresh } = useTask3Resource(puzzlesApi.list)
  const [selected, setSelected] = useState(null)
  const [solved, setSolved] = useState(() => readSolved(playerId))
  const puzzles = data?.items ?? []
  const solvedCount = puzzles.filter((item) => solved.has(puzzleKey(item))).length
  const current = puzzles.find((item) => puzzleKey(item) === selected)
    ?? puzzles.find((item) => !solved.has(puzzleKey(item)))
    ?? puzzles[0]

  if (loading) return <LoadingState label="Finding the positions from your reviewed games…" />
  if (error) return <ErrorState title="Practice is unavailable" message={error} onRetry={refresh} />
  if (!current) {
    return (
      <EmptyState
        title="No positions to practise yet"
        hint="Analyse one of your completed games. Positions where the review found a blunder can appear here."
        action={<Link to="/ai" className="btn primary">Play a game</Link>}
      />
    )
  }

  const after = puzzles.indexOf(current) + 1
  const next = [...puzzles.slice(after), ...puzzles.slice(0, after - 1)]
    .find((item) => !solved.has(puzzleKey(item)))
  const key = puzzleKey(current)

  function markSolved() {
    const updated = new Set([...solved, key])
    setSelected(key)
    setSolved(updated)
    saveSolved(playerId, updated)
  }

  return (
    <div className="task3-arena task3-practice">
      <PuzzleBoard
        key={key}
        puzzle={current}
        alreadySolved={solved.has(key)}
        onSolved={markSolved}
        onNext={next ? () => setSelected(puzzleKey(next)) : null}
        nextLabel={solved.has(key) ? 'Next unsolved position' : 'Skip to next position'}
      />
      <aside className="card task3-side" aria-label="Practice queue">
        <div className="task3-panel-heading">
          <h2>Your positions</h2>
          <span className="task3-score">{solvedCount} / {puzzles.length} solved</span>
        </div>
        <progress className="task3-practice-progress" max={puzzles.length} value={solvedCount}
          aria-label="Puzzle completion" />
        <ol className="task3-puzzle-list">
          {puzzles.map((item, index) => (
            <li key={puzzleKey(item)}>
              <button
                type="button"
                className="task3-puzzle-option"
                aria-current={puzzleKey(item) === key ? 'step' : undefined}
                onClick={() => setSelected(puzzleKey(item))}
              >
                <span className={`sq sq-${item.colour}`} aria-hidden="true" />
                <span>Position {index + 1} <small>Move {notation(item.ply)}</small></span>
                {solved.has(puzzleKey(item)) && <span className="task3-grade" data-grade="Best">Solved</span>}
              </button>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  )
}
