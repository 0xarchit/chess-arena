import { useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import ChessBoard from '../components/ChessBoard.jsx'
import { featuredPly, openings } from './openings.js'

export default function OpeningStudy() {
  const [line, setLine] = useState(0)
  const [ply, setPly] = useState(featuredPly)
  const { name, code, positions } = openings[line]
  const current = positions[ply]
  const last = positions.length - 1

  return (
    <section id="opening-study" className="landing-study" aria-labelledby="opening-title">
      <div className="landing-study-copy">
        <h2 id="opening-title">Opening<br /><em>studio.</em></h2>
        <p>Step through a classic opening, one move at a time.</p>
        <label htmlFor="landing-opening">Choose an opening</label>
        <div className="landing-select">
          <select id="landing-opening" value={line} onChange={event => {
            setLine(Number(event.target.value))
            setPly(1)
          }}>
            {openings.map((opening, index) => <option value={index} key={opening.code}>{opening.name}</option>)}
          </select>
        </div>
        <div className="landing-annotation" aria-live="polite" aria-atomic="true">
          <strong>{current.label}</strong>
          <p>{current.note}</p>
        </div>
      </div>
      <div className="landing-study-board">
        <div className="landing-board-heading"><strong>{name}</strong><span>ECO {code}</span></div>
        <div inert="" aria-hidden="true">
          <ChessBoard fen={current.fen} lastMove={current.lastMove} theme="walnut" readOnly showHints={false} />
        </div>
        <div className="landing-replay-controls">
          <button aria-label="Restart opening" type="button" disabled={ply === 0} onClick={() => setPly(0)}><RotateCcw /></button>
          <span>Move {Math.ceil(ply / 2)} of {Math.ceil(last / 2)}</span>
          <button aria-label="Previous move" type="button" disabled={ply === 0} onClick={() => setPly(ply - 1)}><ChevronLeft /></button>
          <button aria-label="Next move" type="button" disabled={ply === last} onClick={() => setPly(ply + 1)}><ChevronRight /></button>
        </div>
      </div>
    </section>
  )
}
