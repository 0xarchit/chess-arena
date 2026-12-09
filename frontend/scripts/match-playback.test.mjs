import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { materialLabel, moveLabel, playbackPosition } from '../src/components/matchPlayback.js'

function snapshot(positions) {
  const board = new Chess()
  const initialFen = board.fen()
  const moves = positions.map((position) => {
    const move = board.move(position)
    return { uci: move.lan, san: move.san, fen: board.fen() }
  })
  return { initialFen, fen: board.fen(), moves }
}

test('a historical position stays pinned when a live move arrives', () => {
  const oldGame = snapshot(['e4', 'e5'])
  const newGame = snapshot(['e4', 'e5', 'Nf3'])
  const before = playbackPosition(oldGame, 1)
  const after = playbackPosition(newGame, 1)

  assert.equal(after.ply, before.ply)
  assert.equal(after.fen, before.fen)
  assert.deepEqual(after.lastMove, { from: 'e2', to: 'e4' })
  assert.equal(after.viewingHistory, true)
  assert.equal(after.total, 3)
})

test('returning live shows the authoritative board and current highlight', () => {
  const game = snapshot(['e4', 'e5', 'Nf3'])
  const live = playbackPosition(game, null)

  assert.equal(live.fen, game.fen)
  assert.equal(live.ply, 3)
  assert.deepEqual(live.lastMove, { from: 'g1', to: 'f3' })
  assert.equal(live.viewingHistory, false)
  assert.equal(moveLabel(live.move, live.ply), '2. Nf3')
})

test('opening position uses the game’s initial FEN and clears the highlight', () => {
  const game = snapshot(['d4', 'd5'])
  const first = playbackPosition(game, -1)
  const last = playbackPosition(game, 99)

  assert.equal(first.fen, game.initialFen)
  assert.equal(first.lastMove, null)
  assert.equal(first.ply, 0)
  assert.equal(last.ply, 2)
  assert.equal(moveLabel(last.move, last.ply), '1… d5')
})

test('the material indicator follows the viewed position after a capture', () => {
  const game = snapshot(['e4', 'd5', 'exd5'])

  assert.equal(materialLabel(playbackPosition(game, 2).fen), 'Material even')
  assert.equal(materialLabel(playbackPosition(game, 3).fen), 'White +1 material')
})
