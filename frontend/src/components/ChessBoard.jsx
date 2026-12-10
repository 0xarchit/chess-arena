import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import ChessPiece from './ChessPiece.jsx'
import { chessTransition, layerPosition, moveDuration, pieceList, reconcilePieces } from './chessMotion.js'
import { playChessSound } from '../hooks/chessSounds.js'
import { premoveChoices } from './premove.js'
import styles from './ChessBoard.module.css'

const pieceName = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }
const directions = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
const squaresByOrientation = {
  white: Array.from({ length: 64 }, (_, i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8))),
  black: Array.from({ length: 64 }, (_, i) => 'hgfedcba'[i % 8] + (1 + Math.floor(i / 8))),
}

const preference = '(prefers-reduced-motion: reduce)'
const waitsForMove = 8_000

function PieceLayer({ fen, flipped, animate, animationKey, lastMove, enableSounds, drag }) {
  const sequence = useRef(0)
  const nextId = () => String(sequence.current++)
  const [frame, setFrame] = useState(() => ({
    pieces: pieceList(fen).map(piece => ({ ...piece, id: nextId() })),
    motion: false, fading: null, promotion: null,
  }))
  const previous = useRef({ frame, fen, flipped, animationKey })

  useLayoutEffect(() => {
    const old = previous.current
    if (old.fen === fen && old.flipped === flipped && old.animationKey === animationKey) return
    const adjacent = animate && old.flipped === flipped && old.animationKey === animationKey &&
      chessTransition(old.fen, fen, lastMove)
    const animated = Boolean(adjacent) && !window.matchMedia(preference).matches
    const pieces = reconcilePieces(old.frame.pieces, pieceList(fen), adjacent, nextId)
    const fading = animated && adjacent.capture
      ? old.frame.pieces.find(piece => piece.square === adjacent.capture) : null
    const moving = animated && adjacent.move.promotion
      ? old.frame.pieces.find(piece => piece.square === adjacent.tracks[0].from) : null
    const promotion = moving ? { id: moving.id, before: moving.type } : null
    const next = { pieces, motion: animated, fading, promotion }
    previous.current = { frame: next, fen, flipped, animationKey }
    setFrame(next)
    if (enableSounds && adjacent && !adjacent.reverse) {
      const check = adjacent.move.san.endsWith('+') || adjacent.move.san.endsWith('#')
      playChessSound(check ? 'check' : adjacent.capture ? 'capture' : 'move')
    }
  }, [fen, flipped, animate, animationKey, lastMove, enableSounds])

  useEffect(() => {
    if (!frame.fading && !frame.promotion) return
    const timer = window.setTimeout(() => {
      setFrame(current => ({ ...current, fading: null, promotion: null }))
    }, moveDuration)
    return () => window.clearTimeout(timer)
  }, [frame.fading, frame.promotion])

  function visual(piece, ghost = false) {
    const { x, y } = layerPosition(piece.square, flipped)
    const holding = !ghost && drag?.square === piece.square && drag.active
    const style = {
      '--piece-x': x,
      '--piece-y': y,
      '--drag-x': holding ? `${drag.dx}px` : '0px',
      '--drag-y': holding ? `${drag.dy}px` : '0px',
    }
    const kind = frame.promotion?.id === piece.id ? frame.promotion.before : piece.type
    return (
      <span key={ghost ? `captured-${piece.id}` : piece.id} className={styles.pieceTrack} style={style}
        data-chess-piece={piece.square} data-sliding={frame.motion || drag?.settling === piece.square}
        data-dragging={Boolean(holding)} data-captured={ghost}>
        <ChessPiece type={kind} color={piece.color} />
      </span>
    )
  }

  return (
    <div className={styles.pieceLayer} aria-hidden="true">
      {frame.fading && visual(frame.fading, true)}
      {frame.pieces.map(piece => visual(piece))}
    </div>
  )
}

function Promotion({ choices, onPick, onCancel }) {
  function key(event) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onCancel()
    }
    if (!['ArrowLeft', 'ArrowRight', 'Tab'].includes(event.key)) return
    const buttons = [...event.currentTarget.querySelectorAll('button')]
    const current = buttons.indexOf(document.activeElement)
    const change = event.key === 'ArrowLeft' || event.shiftKey ? -1 : 1
    event.preventDefault()
    event.stopPropagation()
    buttons[(current + change + buttons.length) % buttons.length]?.focus()
  }

  return (
    <div className={styles.promotion} role="dialog" aria-modal="true" aria-label="Choose a promotion piece" onKeyDown={key}>
      <strong>Promote pawn</strong>
      <div className={styles.options}>
        {choices.map((move, i) => (
          <button className={styles.promotionPiece} type="button" key={move.promotion} autoFocus={i === 0}
            aria-label={pieceName[move.promotion]} onClick={() => onPick(move)}>
            <ChessPiece type={move.promotion} color={move.color} />
            <span>{pieceName[move.promotion]}</span>
          </button>
        ))}
      </div>
      <button className="btn ghost" type="button" onClick={onCancel}>Cancel</button>
    </div>
  )
}

function Board({
  chess, fen, orientation = 'white', onMove, readOnly = false, lastMove, pendingMove = false,
  theme = 'olive', showCoordinates = true, showHints = true, showLastMove = true,
  optimistic = false, animate = true, animationKey, enableSounds = false, hintMove,
  premoveColour, queuedMove, onPremove, onCancelPremove,
}) {
  const [selection, setSelection] = useState(null)
  const [promotion, setPromotion] = useState(null)
  const [focused, setFocused] = useState(0)
  const [local, setLocal] = useState(null)
  const [drag, setDrag] = useState(null)
  const squares = useRef([])
  const pointer = useRef(null)
  const ignoreClick = useRef(0)
  const locked = useRef(null)
  const prediction = local?.before === fen && local?.key === animationKey ? local : null
  const choosingPremove = Boolean(premoveColour && onPremove)
  const interactive = (choosingPremove || (!readOnly && Boolean(onMove))) && !pendingMove && !prediction
  const inputColour = choosingPremove ? premoveColour : chess.turn()
  const selected = interactive && selection?.fen === fen ? selection.square : null
  const choices = interactive && promotion?.fen === fen ? promotion.options : null
  const legal = selected && !choosingPremove ? chess.moves({ square: selected, verbose: true }) : []
  const display = prediction?.after ?? fen
  const visible = useMemo(() => display === fen ? chess : new Chess(display), [chess, display, fen])
  const marked = prediction ?? lastMove
  const checked = visible.isCheck() ? visible.turn() : null
  const flipped = orientation === 'black'

  useEffect(() => {
    if (!local) return
    if (!prediction) {
      locked.current = null
      setLocal(null)
      return
    }
    const timer = window.setTimeout(() => {
      if (locked.current !== local) return
      locked.current = null
      setLocal(null)
    }, waitsForMove)
    return () => window.clearTimeout(timer)
  }, [local, prediction])

  function submit(move) {
    if (locked.current) return
    setSelection(null)
    setPromotion(null)
    if (choosingPremove) return onPremove(move)
    if (!optimistic) return onMove(move.lan, move.san, move.promotion)
    const proposed = { before: fen, after: move.after, key: animationKey, from: move.from, to: move.to }
    locked.current = proposed
    setLocal(proposed)
    function reject() {
      if (locked.current !== proposed) return
      locked.current = null
      setLocal(null)
    }
    try {
      Promise.resolve(onMove(move.lan, move.san, move.promotion))
        .then(result => { if (result === false) reject() }, reject)
    } catch {
      reject()
    }
  }

  function consider(from, to) {
    if (!interactive || !from || !to) return false
    const piece = chess.get(from)
    if (piece?.color !== inputColour) return false
    const options = choosingPremove ? premoveChoices(piece, from, to) :
      chess.moves({ square: from, verbose: true }).filter(move => move.to === to)
    if (!options.length) return false
    if (options.length > 1) setPromotion({ fen, options })
    else submit(options[0])
    return true
  }

  function activate(event, square, piece) {
    if (!interactive || choices || (event.detail && performance.now() < ignoreClick.current)) return
    if (selected === square) setSelection(null)
    else if (!consider(selected, square)) {
      setSelection(piece?.color === inputColour ? { fen, square } : null)
    }
  }

  function navigate(event, index) {
    if (event.key === 'Escape' && interactive && (selected || queuedMove) && !choices) {
      event.stopPropagation()
      setSelection(null)
      if (queuedMove) onCancelPremove?.()
      return
    }
    const direction = directions[event.key]
    if (!direction) return
    event.preventDefault()
    event.stopPropagation()
    const row = Math.min(7, Math.max(0, Math.floor(index / 8) + direction[0]))
    const col = Math.min(7, Math.max(0, index % 8 + direction[1]))
    squares.current[row * 8 + col]?.focus()
  }

  function pointerDown(event, square) {
    if (event.button !== 0 || !event.isPrimary) return
    pointer.current = { id: event.pointerId, square, x: event.clientX, y: event.clientY, fen, active: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pointerMove(event) {
    const origin = pointer.current
    if (!origin || origin.id !== event.pointerId || origin.fen !== fen || !interactive) return
    const dx = event.clientX - origin.x
    const dy = event.clientY - origin.y
    if (!origin.active && Math.hypot(dx, dy) < 5) return
    if (!origin.active) {
      origin.active = true
      setSelection({ fen, square: origin.square })
    }
    setDrag({ square: origin.square, dx, dy, active: true })
  }

  function pointerEnd(event, drop) {
    const origin = pointer.current
    if (!origin || origin.id !== event.pointerId) return
    pointer.current = null
    if (!origin.active) return
    ignoreClick.current = performance.now() + 110
    setDrag({ settling: origin.square })
    if (!drop || origin.fen !== fen) return
    const square = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-chess-square]')
    if (!event.currentTarget.parentElement.contains(square)) return
    consider(origin.square, square.dataset.chessSquare)
  }

  return (
    <div className={styles.frame} data-board-theme={theme}>
      <div className={styles.board} aria-label={flipped ? 'Chessboard, Black side' : 'Chessboard, White side'}
        role="group" aria-busy={pendingMove}>
        {squaresByOrientation[flipped ? 'black' : 'white'].map((square, i) => {
          const row = Math.floor(i / 8)
          const col = i % 8
          const piece = visible.get(square)
          const highlighted = showLastMove && (marked?.from === square || marked?.to === square)
          const inCheck = piece?.type === 'k' && piece.color === checked
          const target = legal.some(move => move.to === square)
          const premoveSquare = queuedMove?.from === square || queuedMove?.to === square
          const hintSquare = !prediction && (hintMove?.from === square || hintMove?.to === square)
          const movable = interactive && !choices && piece?.color === inputColour
          const className = [
            styles.square, (row + col) % 2 ? styles.dark : styles.light,
            highlighted && styles.lastMove, premoveSquare && styles.premove,
            hintSquare && styles.hintMove, inCheck && styles.check, selected === square && styles.selected,
          ].filter(Boolean).join(' ')
          const label = `${square}${piece ? `, ${piece.color === 'w' ? 'White' : 'Black'} ${pieceName[piece.type]}` : ''}${inCheck ? ', in check' : ''}${target ? ', legal destination' : ''}${premoveSquare ? ', premove' : ''}${hintSquare ? ', suggested move' : ''}`
          return (
            <button key={square} type="button" className={className} aria-label={label} aria-disabled={!interactive || Boolean(choices)}
              data-chess-square={square} data-draggable={movable}
              tabIndex={i === focused && !choices ? 0 : -1}
              ref={node => { squares.current[i] = node }}
              onFocus={() => setFocused(i)}
              onKeyDown={event => navigate(event, i)}
              onClick={event => activate(event, square, piece)}
              onPointerDown={movable ? event => pointerDown(event, square) : undefined}
              onPointerMove={pointerMove}
              onPointerUp={event => pointerEnd(event, true)}
              onPointerCancel={event => pointerEnd(event, false)}
              onLostPointerCapture={event => pointerEnd(event, false)}>
              {showCoordinates && col === 0 && <span className={styles.rank} aria-hidden="true">{square[1]}</span>}
              {showCoordinates && row === 7 && <span className={styles.file} aria-hidden="true">{square[0]}</span>}
              {showHints && target && <span className={piece ? styles.capture : styles.dot} aria-hidden="true" />}
            </button>
          )
        })}
        <PieceLayer fen={display} flipped={flipped} animate={animate} animationKey={animationKey}
          lastMove={marked} enableSounds={enableSounds} drag={drag?.settling || interactive ? drag : null} />
      </div>
      {choices && <Promotion choices={choices} onPick={submit} onCancel={() => {
        setPromotion(null)
        squares.current[focused]?.focus()
      }} />}
    </div>
  )
}

function ChessBoard(props) {
  const chess = useMemo(() => {
    try { return new Chess(props.fen) } catch { return null }
  }, [props.fen])
  if (!chess) return <div className={styles.unavailable} role="status">Board unavailable</div>
  return <Board {...props} chess={chess} />
}

export default memo(ChessBoard)
