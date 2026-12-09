import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { chessTransition, pieceList, reconcilePieces } from '../src/components/chessMotion.js'

function frame(fen, move) {
  const chess = new Chess(fen)
  const before = chess.fen()
  chess.move(move)
  return { before, after: chess.fen() }
}

function place(fen) {
  return pieceList(fen).map(piece => ({ ...piece, id: piece.square }))
}

test('normal moves retain the moved piece and stationary piece identities', () => {
  const { before, after } = frame(undefined, 'e4')
  const motion = chessTransition(before, after, { from: 'e2', to: 'e4' })
  const next = reconcilePieces(place(before), pieceList(after), motion, () => 'new')
  assert.deepEqual(motion.tracks, [{ from: 'e2', to: 'e4' }])
  assert.equal(next.find(piece => piece.square === 'e4').id, 'e2')
  assert.equal(next.find(piece => piece.square === 'a1').id, 'a1')
  assert.equal(chessTransition(after, after), null)
})

test('castling maps the king and rook in both directions', () => {
  const { before, after } = frame('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'O-O')
  assert.deepEqual(chessTransition(before, after).tracks, [
    { from: 'e1', to: 'g1' }, { from: 'h1', to: 'f1' },
  ])
  assert.deepEqual(chessTransition(after, before).tracks, [
    { from: 'g1', to: 'e1' }, { from: 'f1', to: 'h1' },
  ])
})

test('en passant removes the pawn from its actual square', () => {
  const { before, after } = frame('7k/8/8/3pP3/8/8/8/K7 w - d6 0 1', 'exd6')
  assert.equal(chessTransition(before, after).capture, 'd5')
  assert.deepEqual(chessTransition(before, after).tracks, [{ from: 'e5', to: 'd6' }])
})

test('promotion keeps the pawn identity at arrival', () => {
  const { before, after } = frame('7k/P7/8/8/8/8/8/K7 w - - 0 1', 'a8=N')
  const motion = chessTransition(before, after)
  const next = reconcilePieces(place(before), pieceList(after), motion, () => 'new')
  assert.equal(motion.move.promotion, 'n')
  assert.deepEqual(next.find(piece => piece.square === 'a8'), {
    square: 'a8', type: 'n', color: 'w', id: 'a7',
  })
})

test('position jumps snap and captures distinguish an attacker from its target', () => {
  const chess = new Chess()
  const start = chess.fen()
  for (const move of ['e4', 'd5']) chess.move(move)
  const previous = chess.fen()
  chess.move('exd5')
  const next = chess.fen()
  const motion = chessTransition(previous, next)
  assert.equal(motion.capture, 'd5')
  assert.equal(reconcilePieces(place(previous), pieceList(next), motion, () => 'new')
    .find(piece => piece.square === 'd5').id, 'e4')
  assert.equal(chessTransition(start, next), null)
})

test('authoritative board resets work with animation disabled', () => {
  const { before, after } = frame(undefined, 'e4')
  const pieces = reconcilePieces(place(after), pieceList(before), false, () => 'restored')
  assert.equal(pieces.find(piece => piece.square === 'e2').id, 'restored')
  assert.equal(pieces.find(piece => piece.square === 'a1').id, 'a1')
})
