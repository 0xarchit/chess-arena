import { DEFAULT_POSITION } from 'chess.js'

const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

export function playbackPosition(game, cursor) {
  const total = game.moves.length
  const ply = Math.max(0, Math.min(total, cursor ?? total))
  const viewingHistory = ply < total
  const move = game.moves[ply - 1]
  const fen = viewingHistory
    ? move?.fen ?? game.initialFen ?? DEFAULT_POSITION
    : game.fen

  return {
    fen,
    move,
    ply,
    total,
    viewingHistory,
    lastMove: move?.uci ? { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) } : null,
  }
}

export function moveLabel(move, ply) {
  if (!move) return 'Starting position'
  const number = Math.ceil(ply / 2)
  return `${number}${ply % 2 ? '.' : '…'} ${move.san}`
}

export function materialLabel(fen) {
  const [board = ''] = fen.split(' ')
  let total = 0
  for (const symbol of board) {
    const lower = symbol.toLowerCase()
    if (Object.hasOwn(pieceValues, lower)) {
      total += lower === symbol ? -pieceValues[lower] : pieceValues[lower]
    }
  }
  if (!total) return 'Material even'
  return `${total > 0 ? 'White' : 'Black'} +${Math.abs(total)} material`
}
