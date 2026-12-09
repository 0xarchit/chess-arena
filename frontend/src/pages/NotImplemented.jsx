import { Link, useParams } from 'react-router-dom'

/**
 * Placeholder for routes owned by the other frontend assignments
 * (Frontend 2: live game room; Frontend 3: AI review / Play vs AI).
 * Task 1 keeps the routes registered so navigation links resolve.
 */
export default function NotImplemented({ owner }) {
  const { id, gameId } = useParams()
  return (
    <div className="card" style={{ maxWidth: 560, margin: '3rem auto', textAlign: 'center' }}>
      <h1 style={{ fontSize: '1.2rem', marginTop: 0 }}>Not built yet</h1>
      <p>
        {id && <>Game <code>{id}</code> — </>}
        {gameId && <>Review <code>{gameId}</code> — </>}
        this screen is owned by <strong>{owner}</strong>.
      </p>
      <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>
        Task 1 (lobby &amp; accounts) links here and hands over the session.
      </p>
      <Link className="btn" to="/">Back to lobby</Link>
    </div>
  )
}
