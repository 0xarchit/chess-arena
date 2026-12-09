import { NavLink, Outlet, Link } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import Footer from './Footer.jsx'

export default function Layout() {
  const { user, logout } = useSession()

  return (
    <div className="app-shell">
      <header className="topnav">
        <div className="container inner">
          <Link to="/" className="brand">
            <span className="mark" aria-hidden="true" />
            Chess Arena
          </Link>
          <nav className="navlinks" aria-label="Main navigation">
            {user && <NavLink to="/" end>Play</NavLink>}
            <NavLink to="/leaderboard">Leaderboard</NavLink>
            {user && <NavLink to={`/u/${user.username}`}>Profile</NavLink>}
            {user?.role === 'ADMIN' && <NavLink to="/admin">Admin</NavLink>}
          </nav>
          <div className="nav-spacer" />
          {user ? (
            <div className="nav-user">
              <Link
                to={`/u/${user.username}`}
                title="Your profile"
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text)', fontWeight: 600 }}
              >
                <span className="avatar" aria-hidden="true">
                  {user.username[0].toUpperCase()}
                </span>
                {user.username}
              </Link>
              <button className="btn" onClick={logout} type="button">
                Sign out
              </button>
            </div>
          ) : (
            <div className="nav-user">
              <Link to="/login">Sign in</Link>
              <Link className="btn" to="/signup">Create account</Link>
            </div>
          )}
        </div>
      </header>
      <main className="main">
        <div className="container">
          <Outlet />
        </div>
      </main>
      <Footer />
    </div>
  )
}
