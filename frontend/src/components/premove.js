import { Chess } from 'chess.js'

export function premoveChoices(piece, from, to) {
  if (!piece || from === to) return []
  const dx = Math.abs(to.charCodeAt(0) - from.charCodeAt(0))
  const dy = Number(to[1]) - Number(from[1])
  const distance = Math.abs(dy)
  const direction = piece.color === 'w' ? 1 : -1
  const home = piece.color === 'w' ? '1' : '8'
  const pawnHome = piece.color === 'w' ? '2' : '7'
  const diagonal = dx === distance
  const straight = dx === 0 || dy === 0
  const allowed = {
    p: dx <= 1 && dy === direction || dx === 0 && from[1] === pawnHome && dy === 2 * direction,
    n: dx * distance === 2,
    b: diagonal,
    r: straight,
    q: straight || diagonal,
    k: Math.max(dx, distance) === 1 || from === `e${home}` && dy === 0 && dx === 2,
  }
  if (!allowed[piece.type]) return []
  const move = { from, to, color: piece.color }
  return piece.type === 'p' && (to[1] === '1' || to[1] === '8')
    ? ['q', 'r', 'b', 'n'].map(promotion => ({ ...move, promotion }))
    : [move]
}

export function readyPremove(queued, before, next) {
  if (!queued || before.status !== 'ACTIVE' || before.turn === before.colour ||
    !next.clockRunning || next.turn !== before.colour ||
    queued.moveNo !== before.moveNo || next.moveNo !== before.moveNo + 1 ||
    queued.positionRevision !== (next.positionRevision ?? 0)) return null
  const position = new Chess(next.fen)
  return position.moves({ square: queued.from, verbose: true }).find(move =>
    move.to === queued.to && move.promotion === queued.promotion) ?? null
}
