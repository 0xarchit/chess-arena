import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-col">
          <div className="brand" style={{ fontSize: '1rem' }}>
            <span className="mark" aria-hidden="true" />
            Chess Arena
          </div>
          <p className="footer-note">
            Rated real-time chess, an adaptive AI opponent, and a coach that
            explains every blunder.
          </p>
        </div>
        <nav className="footer-col" aria-label="Footer">
          <h3>Play</h3>
          <Link to="/">Lobby</Link>
          <Link to="/ai">Play vs AI</Link>
          <Link to="/leaderboard">Leaderboard</Link>
        </nav>
        <div className="footer-col">
          <h3>Demo</h3>
          <p className="footer-note">
            Sign in with <code>riya</code> / <code>Demo@1234</code> (any of the
            eight seeded players works).
          </p>
        </div>
      </div>
      <div className="container footer-base">
        <span>Team round · PS 02 · Online Chess Arena</span>
      </div>
    </footer>
  )
}
