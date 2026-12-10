import { ArrowUpRight, Eye } from 'lucide-react'
import { Link } from 'react-router-dom'
import ChessBoard from './ChessBoard.jsx'
import { ArenaMark, PlayerAvatar } from './ArenaIdentity.jsx'
import QuickMatchButton from './QuickMatchButton.jsx'

export default function LiveGames({ live, onFindMatch, searching }) {
  if (!live?.length) {
    return (
      <div className="arena-live-empty">
        <ArenaMark />
        <div><h3>The boards are quiet</h3><p>Live games will appear here as players take their seats.</p></div>
        {onFindMatch && <QuickMatchButton onClick={onFindMatch} searching={searching} />}
      </div>
    )
  }

  return (
    <ul className="arena-live-list">
      {live.map((game) => (
        <li key={game.id} className="arena-live-game">
          {game.fen && <div className="arena-mini-board" aria-hidden="true" inert=""><ChessBoard fen={game.fen} lastMove={game.lastMove} readOnly showCoordinates={false} animate={false} enableSounds={false} /></div>}
          <div className="arena-live-pair">
            <span className="arena-live-player"><PlayerAvatar name={game.white} /><strong>{game.white}</strong><span>{game.whiteRating ?? '—'}</span></span>
            <span className="arena-live-player"><PlayerAvatar name={game.black} /><strong>{game.black}</strong><span>{game.blackRating ?? '—'}</span></span>
          </div>
          <div className="arena-live-details">
            <span><span className="arena-presence" /> {game.status === 'WAITING' ? 'Waiting' : 'Live'} · {game.timeControl}</span>
            {game.viewers != null && <span><Eye size={15} aria-hidden="true" /> {game.viewers} watching</span>}
          </div>
          <Link className="btn ghost arena-icon-copy" to={`/watch/${game.id}`}>Watch Game <ArrowUpRight /></Link>
        </li>
      ))}
    </ul>
  )
}
