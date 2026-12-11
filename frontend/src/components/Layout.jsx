import { Suspense, useEffect, useRef } from 'react'
import { ChartNoAxesColumnIncreasing, CircleUserRound, Eye, LogOut, Settings, Shield, Swords, Volume2, X, Zap } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { useChessSoundPreference } from '../hooks/chessSounds.js'
import { ArenaMark, PlayerAvatar } from './ArenaIdentity.jsx'
import { LoadingState } from './States.jsx'
import { USE_MOCK } from '../api/client.js'
import '../styles/arena.css'

const routes = [
  { to: '/', label: 'Play Arena', icon: Swords },
  { to: '/ai', label: 'Play vs AI', icon: Zap },
  { to: '/#live-games', label: 'Live Games', icon: Eye },
  { to: '/leaderboard', label: 'Leaderboard', icon: ChartNoAxesColumnIncreasing },
]

export default function Layout() {
  const { user, logout, restoring } = useSession()
  const location = useLocation()
  const settings = useRef(null)
  const [soundEnabled, setSoundEnabled] = useChessSoundPreference()
  const isGame = /^\/(game|watch)\//.test(location.pathname) || (location.pathname === '/ai' && new URLSearchParams(location.search).has('game'))
  const activeLive = location.pathname === '/' && location.hash === '#live-games'
  const isLanding = location.pathname === '/' && !user && !restoring

  useEffect(() => {
    if (!activeLive) return
    const frame = requestAnimationFrame(() => document.getElementById('live-games')?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [activeLive])

  return (
    <div className={`arena-shell${isGame ? ' arena-shell--focus' : ''}${!user ? ' arena-shell--guest' : ''}${isLanding ? ' arena-shell--landing' : ''}`}>
      <a className="arena-skip" href="#arena-content">Skip to content</a>
      <header className="arena-navigation">
        <Link className="arena-brand" to="/" aria-label="Chess Arena home"><ArenaMark /><span>Chess<span>Arena</span></span></Link>
        {!isGame && (
          <nav className="arena-navigation-links" aria-label="Main navigation">
            {isLanding && <><a href="#play-modes">Play modes</a><a href="#opening-study">Opening studio</a><a href="#live-games">Live games</a></>}
            {routes.map(({ to, label, icon: Icon }) => {
              if (!user && to !== '/leaderboard') return null
              if (to.includes('#')) {
                return <Link key={to} className={activeLive ? 'active' : undefined} aria-current={activeLive ? 'location' : undefined} to={to}><Icon />{label}</Link>
              }
              return <NavLink key={to} end={to === '/'} className={({ isActive }) => isActive && !activeLive ? 'active' : undefined} to={to}><Icon />{label}</NavLink>
            })}
            {user && <NavLink to={`/u/${encodeURIComponent(user.username)}`}><CircleUserRound />Profile</NavLink>}
            {['ADMIN', 'DEMO_ADMIN'].includes(user?.role) && <NavLink to="/admin"><Shield />Admin</NavLink>}
          </nav>
        )}
        <div className="arena-identity">
          {user ? (
            <>
              {isGame && <Link className="arena-back" to="/">Back to Arena</Link>}
              {!isGame && (
                <Link className="arena-account" to={`/u/${encodeURIComponent(user.username)}`}>
                  <PlayerAvatar name={user.username} />
                  <span className="arena-account-copy"><strong>{user.username}</strong>{user.ratings?.blitz != null && <span aria-label="Blitz rating"><span className="arena-presence" /> {user.ratings.blitz} Blitz</span>}</span>
                </Link>
              )}
              <button className="arena-icon-button" type="button" aria-label="Settings" title="Settings" onClick={() => settings.current.showModal()}><Settings /></button>
            </>
          ) : (
            <>
              <Link className="arena-account-link" to="/login">Sign in</Link>
              <Link className="btn primary arena-signup" to="/signup">Join the arena</Link>
            </>
          )}
        </div>
      </header>
      <main id="arena-content" className="arena-main">
        <Suspense fallback={<LoadingState label="Loading page…" />}>
          <Outlet />
        </Suspense>
      </main>
      <dialog ref={settings} className="arena-dialog" aria-labelledby="arena-settings-title">
        <div className="arena-dialog-head">
          <h2 id="arena-settings-title">Settings</h2>
          <button className="arena-icon-button" type="button" onClick={() => settings.current.close()} aria-label="Close settings"><X /></button>
        </div>
        <label className="arena-setting">
          <Volume2 />
          <span><strong>Game sounds</strong><small>Moves, checks, clocks and results</small></span>
          <input type="checkbox" checked={soundEnabled} onChange={(event) => setSoundEnabled(event.target.checked)} />
        </label>
        {user && <button className="btn ghost arena-icon-copy" type="button" onClick={() => { settings.current.close(); logout() }}><LogOut />Sign out</button>}
        {user && !user.isDemo && !USE_MOCK && <Link className="btn ghost" to="/account" onClick={() => settings.current.close()}>Manage account</Link>}
      </dialog>
    </div>
  )
}
