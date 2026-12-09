import { Chess } from 'chess.js'

const files = 'abcdefgh'
export const moveDuration = 150

export function pieceList(fen) {
  return new Chess(fen).board().flat().filter(Boolean)
}

export function squaresForMove(move) {
  const tracks = [{ from: move.from, to: move.to }]
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    const rank = move.from[1]
    tracks.push({
      from: (move.isKingsideCastle() ? 'h' : 'a') + rank,
      to: (move.isKingsideCastle() ? 'f' : 'd') + rank,
    })
  }
  const capture = move.isEnPassant() ? move.to[0] + move.from[1] : move.captured ? move.to : null
  return { tracks, capture }
}

function consecutive(before, after, likely) {
  const board = new Chess(before)
  const target = new Chess(after).fen()
  if (board.turn() === new Chess(after).turn()) return null
  if (likely?.from) {
    const candidate = board.moves({ square: likely.from, verbose: true }).find(move =>
      move.to === likely.to && move.after === target)
    if (candidate) return candidate
  }
  return board.moves({ verbose: true }).find(move => move.after === target)
}

export function chessTransition(before, after, likely) {
  if (before === after) return null
  const move = consecutive(before, after, likely)
  if (move) return { move, ...squaresForMove(move), reverse: false }
  const preceding = consecutive(after, before)
  if (!preceding) return null
  const { tracks } = squaresForMove(preceding)
  return {
    move: preceding,
    tracks: tracks.map(({ from, to }) => ({ from: to, to: from })),
    capture: null,
    reverse: true,
  }
}

export function layerPosition(square, flipped) {
  const file = files.indexOf(square[0])
  const rank = Number(square[1])
  return { x: flipped ? 7 - file : file, y: flipped ? rank - 1 : 8 - rank }
}

export function reconcilePieces(previous, next, motion, makeId) {
  const previousAt = new Map(previous.map(piece => [piece.square, piece]))
  const arriving = new Map(motion ? motion.tracks.map(({ from, to }) => [to, from]) : [])
  return next.map(piece => {
    const source = arriving.get(piece.square)
    const old = previousAt.get(source ?? piece.square)
    const reused = old && old.color === piece.color && (source || old.type === piece.type)
    return { ...piece, id: reused ? old.id : makeId() }
  })
}
