import { Chess } from 'chess.js'

const lines = [
  {
    name: 'Italian Game', code: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
    notes: [
      'White opens a path for the bishop and takes space in the centre.',
      'Black matches the central pawn and opens the diagonal for the bishop.',
      'The knight develops with an attack on the e5 pawn.',
      'Black brings out a knight to defend e5.',
      'The bishop sights f7, the square guarded only by the black king.',
      'Black mirrors the bishop on the diagonal towards f2.',
    ],
  },
  {
    name: 'Sicilian Defence', code: 'B50',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4'],
    notes: [
      'White occupies the centre with the king’s pawn.',
      'Black challenges d4 from the flank, giving the game an asymmetrical shape.',
      'White develops a knight and prepares to push the d-pawn.',
      'The d-pawn supports c5 and opens a path for the light-squared bishop.',
      'White challenges the c5 pawn and offers to open the centre.',
      'Black trades a flank pawn for a central pawn and opens the c-file.',
    ],
  },
  {
    name: 'Queen’s Gambit', code: 'D30',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'],
    notes: [
      'White claims central space and controls e5.',
      'Black meets the pawn in the centre and controls e4.',
      'White offers the c-pawn to draw the black d-pawn away from the centre.',
      'Black declines the gambit and reinforces d5.',
      'White brings another attacker to d5.',
      'Black develops a knight that helps hold d5.',
    ],
  },
]

export const openings = lines.map(({ name, code, moves, notes }) => {
  const board = new Chess()
  const positions = [{ fen: board.fen(), label: 'Starting position', note: 'White has the first move.' }]
  moves.forEach((san, index) => {
    const move = board.move(san)
    positions.push({
      fen: board.fen(), lastMove: { from: move.from, to: move.to }, san,
      label: `${Math.floor(index / 2) + 1}${move.color === 'w' ? '.' : '…'} ${san}`, note: notes[index],
    })
  })
  return { name, code, positions }
})

export const featuredOpening = openings[0]
export const featuredPly = 5
