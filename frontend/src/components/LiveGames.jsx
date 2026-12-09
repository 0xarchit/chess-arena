import { Link } from 'react-router-dom'

/**
 * P1: live-games list with watch links + online players count, fed by
 * GET /games/live. Shown on the lobby.
 */
export default function LiveGames({ live, onlineCount }) {
  if (!live || live.length === 0) {
    return (
      <p className="live-empty">
        No live games right now — pair up and be the first on the board.
      </p>
    )
  }
  return (
    <div className="live-wrap">
      {onlineCount != null && (
        <div className="online-pill" title="Players currently online">
          <span className="online-dot" aria-hidden="true" />
          {onlineCount} online
        </div>
      )}
      <ul className="live-list">
        {live.map((g) => (
          <li key={g.id} className="live-row">
            <span className="live-players">
              <span className="live-player">
                <span className="sq sq-w" aria-hidden="true" />
                <strong>{g.white}</strong>
                <span className="mono">{g.whiteRating}</span>
              </span>
              <span className="live-vs">vs</span>
              <span className="live-player">
                <span className="sq sq-b" aria-hidden="true" />
                <strong>{g.black}</strong>
                <span className="mono">{g.blackRating}</span>
              </span>
            </span>
            <span className="live-meta">
              <span className="live-tc">{g.timeControl}</span>
              <span className="live-moves">{g.moveCount} moves</span>
              <span className="live-viewers" title="Spectators watching">
                👁 {g.viewers}
              </span>
            </span>
            <Link className="btn ghost live-watch" to={`/watch/${g.id}`}>
              Watch
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
