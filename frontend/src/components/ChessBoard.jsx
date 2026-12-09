import { useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import styles from './ChessBoard.module.css'

const pieceGlyph = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const pieceName = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }
const directions = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }

export default function ChessBoard({
  fen,
  orientation = 'white',
  onMove,
  readOnly = false,
  lastMove,
  pendingMove = false,
  theme = 'olive',
  showCoordinates = true,
  showHints = true,
  showLastMove = true,
}) {
  const [selection, setSelection] = useState(null)
  const [promotion, setPromotion] = useState(null)
  const [focused, setFocused] = useState(0)
  const squares = useRef([])
  const chess = useMemo(() => {
    try { return new Chess(fen) } catch { return null }
  }, [fen])

  if (!chess) return <div className={styles.unavailable} role="status">Board unavailable</div>

  const flip = orientation === 'black'
  const rankFiles = flip ? 'hgfedcba' : 'abcdefgh'
  const board = chess.board()
  const interactive = !readOnly && !pendingMove && Boolean(onMove)
  const selected = interactive && selection?.fen === fen ? selection.square : null
  const choices = interactive && promotion?.fen === fen ? promotion.options : null
  const legal = selected ? chess.moves({ square: selected, verbose: true }) : []
  const grid = Array.from({ length: 64 }, (_, i) => {
    const row = Math.floor(i / 8)
    const col = i % 8
    return { row, col, square: rankFiles[col] + (flip ? row + 1 : 8 - row), piece: board[flip ? 7 - row : row][flip ? 7 - col : col] }
  })
  const checked = chess.isCheck() ? chess.turn() : null

  function submit(move) {
    setSelection(null)
    setPromotion(null)
    onMove(move.lan, move.san, move.promotion)
  }

  function consider(from, to) {
    if (!interactive || !from || !/^[a-h][1-8]$/.test(from)) return false
    const options = chess.moves({ square: from, verbose: true }).filter(move => move.to === to)
    if (!options.length) return false
    if (options.length > 1) setPromotion({ fen, options })
    else submit(options[0])
    return true
  }

  function select(square, piece) {
    if (!interactive || choices) return
    if (selected === square) setSelection(null)
    else if (!consider(selected, square)) {
      setSelection(piece?.color === chess.turn() ? { fen, square } : null)
    }
  }

  function navigate(event, index) {
    if (event.key === 'Escape' && interactive && selected && !choices) {
      event.stopPropagation()
      setSelection(null)
      return
    }
    const direction = directions[event.key]
    if (!direction) return
    event.preventDefault()
    const row = Math.min(7, Math.max(0, Math.floor(index / 8) + direction[0]))
    const col = Math.min(7, Math.max(0, index % 8 + direction[1]))
    squares.current[row * 8 + col]?.focus()
  }

  return (
    <div className={styles.frame} data-board-theme={theme}>
      <div className={styles.board} aria-label={flip ? 'Chessboard, Black side' : 'Chessboard, White side'} role="group" aria-busy={pendingMove}>
        {grid.map(({ row, col, square, piece }, i) => {
          const highlighted = showLastMove && (lastMove?.from === square || lastMove?.to === square)
          const inCheck = piece?.type === 'k' && piece.color === checked
          const target = legal.some(move => move.to === square)
          const className = [
            styles.square, (row + col) % 2 ? styles.dark : styles.light,
            highlighted && styles.lastMove, inCheck && styles.check, selected === square && styles.selected,
          ].filter(Boolean).join(' ')
          const label = `${square}${piece ? `, ${piece.color === 'w' ? 'White' : 'Black'} ${pieceName[piece.type]}` : ''}${inCheck ? ', in check' : ''}${target ? ', legal destination' : ''}`
          return (
            <button key={square} type="button" className={className} aria-label={label} aria-disabled={!interactive}
              tabIndex={i === focused && !choices ? 0 : -1}
              ref={node => { squares.current[i] = node }}
              onFocus={() => setFocused(i)}
              onKeyDown={event => navigate(event, i)}
              onClick={() => select(square, piece)}
              draggable={interactive && !choices && piece?.color === chess.turn()}
              onDragStart={event => {
                event.dataTransfer.setData('text/plain', square)
                event.dataTransfer.effectAllowed = 'move'
                setSelection({ fen, square })
              }}
              onDragOver={event => { if (interactive && target) event.preventDefault() }}
              onDrop={event => {
                event.preventDefault()
                if (!choices) consider(event.dataTransfer.getData('text/plain'), square)
              }}
            >
              {showCoordinates && col === 0 && <span className={styles.rank} aria-hidden="true">{square[1]}</span>}
              {showCoordinates && row === 7 && <span className={styles.file} aria-hidden="true">{square[0]}</span>}
              {showHints && target && <span className={piece ? styles.capture : styles.dot} aria-hidden="true" />}
              {piece && <span className={piece.color === 'w' ? styles.whitePiece : styles.blackPiece} aria-hidden="true">{pieceGlyph[piece.type]}</span>}
            </button>
          )
        })}
      </div>
      {choices && (
        <div className={styles.promotion} role="group" aria-label="Choose a promotion piece">
          <strong>Promote to</strong>
          <div className={styles.options}>
            {choices.map((move, i) => (
              <button className="btn" type="button" key={move.promotion} autoFocus={i === 0}
                aria-label={pieceName[move.promotion]} onClick={() => submit(move)}>{pieceGlyph[move.promotion]}</button>
            ))}
          </div>
          <button className="btn ghost" type="button" onClick={() => {
            setPromotion(null)
            squares.current[focused]?.focus()
          }}>Cancel</button>
        </div>
      )}
    </div>
  )
}
