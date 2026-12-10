import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { premoveChoices, readyPremove } from '../src/components/premove.js'

test('premove input accepts a potential en passant capture and underpromotion', () => {
  const pawn = { color: 'w', type: 'p' }
  assert.equal(premoveChoices(pawn, 'e5', 'd6').length, 1)
  assert.equal(premoveChoices(pawn, 'e5', 'e7').length, 0)
  assert.deepEqual(premoveChoices(pawn, 'e7', 'e8').map(move => move.promotion), ['q', 'r', 'b', 'n'])
})

test('one consecutive opponent move can activate a still-legal premove', () => {
  const position = new Chess()
  position.move('e4')
  position.move('e5')
  const queued = { from: 'g1', to: 'f3', moveNo: 1, positionRevision: 0 }
  const before = { status: 'ACTIVE', colour: 'w', turn: 'b', moveNo: 1 }
  const next = { fen: position.fen(), turn: 'w', clockRunning: true, moveNo: 2 }
  assert.equal(readyPremove(queued, before, next)?.lan, 'g1f3')
  assert.equal(readyPremove(queued, before, { ...next, clockRunning: false }), null)
  assert.equal(readyPremove(queued, before, { ...next, positionRevision: 1 }), null)
  assert.equal(readyPremove(queued, before, { ...next, moveNo: 3 }), null)
  assert.equal(readyPremove({ ...queued, from: 'f2', to: 'e3' }, before, next), null)
})
