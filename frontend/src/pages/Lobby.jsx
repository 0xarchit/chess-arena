import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowRight, Bolt, Bot, Clock3, Eye, Radio, Swords, Timer, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { gamesApi, usersApi } from '../api/endpoints.js'
import { ErrorState, LoadingState } from '../components/States.jsx'
import LiveGames from '../components/LiveGames.jsx'
import ActiveGames from '../components/ActiveGames.jsx'
import ChallengeCard from '../components/ChallengeCard.jsx'
import LobbySocial from '../components/LobbySocial.jsx'
import { ArenaMark, PlayerAvatar } from '../components/ArenaIdentity.jsx'
import useMatchQueue from '../hooks/useMatchQueue.js'
import { USE_MOCK } from '../api/client.js'

const MODES = [
  { id: '1+0', category: 'bullet', title: 'Bullet', icon: Zap, detail: '1 minute · no increment', tone: 'ember' },
  { id: '3+2', category: 'blitz', title: 'Blitz', icon: Bolt, detail: '3 minutes · +2 sec per move', tone: 'gold' },
  { id: '5+0', category: 'blitz', title: 'Blitz', icon: Timer, detail: '5 minutes · no increment', tone: 'lichen' },
  { id: '10+0', category: 'rapid', title: 'Rapid', icon: Clock3, detail: '10 minutes · no increment', tone: 'slate' },
]
const HERO_IMAGE = `${import.meta.env.BASE_URL}arena/arena-knight.jpg`
const timeLabel = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

function ArenaHero() {
  return (
    <section className="arena-hero" aria-labelledby="arena-hero-title">
      <img src={HERO_IMAGE} alt="" width="1536" height="1024" fetchPriority="high" />
      <div className="arena-hero-copy">
        <p className="arena-hero-label">ENTER THE ARENA</p>
        <h1 id="arena-hero-title">Every move<br /> matters.</h1>
        <p>Challenge real players, master your strategy and rise through the ranks.</p>
        <div className="arena-hero-actions">
          <a className="btn primary arena-icon-copy" href="#quick-pair"><Swords />Find a Match <ArrowDownRight className="arena-action-arrow" /></a>
          <Link className="btn arena-icon-copy" to="/ai"><Bot />Challenge AI</Link>
        </div>
      </div>
    </section>
  )
}

function ModeGrid({ ratings, queue }) {
  return (
    <div className="arena-mode-grid">
      {MODES.map(({ id, category, title, icon: Icon, detail, tone }) => (
        <button type="button" className="arena-mode" key={id} data-tone={tone}
          onClick={() => queue.start(id)} disabled={!queue.ready} aria-label={`Find a rated ${id} ${title} match`}>
          <span className="arena-mode-head"><span className="arena-mode-icon"><Icon /></span><span className="arena-mode-rating">{ratings?.[category] ?? '—'} <span>rating</span></span></span>
          <span className="arena-mode-title"><strong>{id}</strong><span>{title}</span></span>
          <span className="arena-mode-foot"><span>{detail}</span><ArrowRight /></span>
        </button>
      ))}
    </div>
  )
}

function Searching({ queue, rating }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])
  const elapsed = Math.max(0, Math.floor((now - (queue.since ?? now)) / 1000))
  const band = 100 + 50 * Math.floor(elapsed / 10)
  const mode = MODES.find(({ id }) => id === queue.searching)

  return (
    <section className="arena-search" aria-label="Matchmaking">
      <div className="arena-search-emblem"><ArenaMark /></div>
      <div>
        <h3 role="status">Finding an opponent</h3>
        <p>{mode ? `${mode.title} ${mode.id}` : queue.searching} · Rated</p>
        <dl className="arena-search-details">
          <div><dt>Your rating</dt><dd>{rating ?? '—'}</dd></div>
          <div><dt>Elapsed</dt><dd>{timeLabel(elapsed)}</dd></div>
          <div><dt>Search range</dt><dd>±{band}</dd></div>
        </dl>
        <div className="arena-search-actions">
          <button className="btn danger" onClick={queue.cancel} type="button">Cancel Search</button>
          {(queue.suggestion || elapsed >= 60) && <Link className="btn ghost arena-icon-copy" to="/ai"><Bot />Play AI instead</Link>}
        </div>
      </div>
    </section>
  )
}

function RecentForm({ history, name }) {
  return (
    <section className="arena-player-overview" aria-label="Your recent matches">
      <div>
        <PlayerAvatar name={name} size="large" />
        <h3>{name}</h3>
        <Link to={`/u/${encodeURIComponent(name)}`}>Player profile <ArrowRight size={14} /></Link>
      </div>
      <div>
        <h3>Recent form</h3>
        {history === null ? <p>Loading matches…</p> : !history.length ? <p>Completed matches will appear here.</p> : (
          <ul className="arena-form-list">
            {history.map(({ id, outcome, label }) => <li key={id}><Link to={`/review/${id}`} data-outcome={outcome} aria-label={label} title={label}>{outcome}</Link></li>)}
          </ul>
        )}
      </div>
    </section>
  )
}

export default function Lobby() {
  const { user } = useSession()
  const queue = useMatchQueue()
  const [live, setLive] = useState(null)
  const [liveError, setLiveError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [history, setHistory] = useState(null)
  const name = user.username

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const data = await gamesApi.live()
        if (!cancelled) {
          setLive(data)
          setLiveError('')
        }
      } catch (error) {
        if (!cancelled) setLiveError(error.message)
      }
    }
    void load()
    const timer = setInterval(load, 15000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [queue.ready, refresh])

  useEffect(() => {
    let current = true
    usersApi.games(name).then(({ items }) => {
      if (!current) return
      setHistory(items.filter((game) => game.status === 'FINISHED' && game.mode !== 'AI').slice(0, 5).map((game) => {
        const white = game.white === name
        const opponent = white ? game.black : game.white
        const won = game.result === (white ? '1-0' : '0-1')
        const draw = game.result === '1/2-1/2'
        return { id: game.id, outcome: draw ? 'D' : won ? 'W' : 'L', label: `${draw ? 'Draw' : won ? 'Win' : 'Loss'} against ${opponent}` }
      }))
    }).catch(() => { if (current) setHistory([]) })
    return () => { current = false }
  }, [name])

  return (
    <div className="arena-lobby">
      <ArenaHero />
      {!USE_MOCK && user.role === 'PLAYER' && <ActiveGames key={user.id} />}
      <section id="quick-pair" className="arena-lobby-section" aria-labelledby="quick-pair-title">
        <header className="arena-section-head">
          <h2 id="quick-pair-title">Quick pairing</h2>
          <span className="arena-section-meta"><Radio size={15} />{queue.ready ? 'Rated matchmaking' : USE_MOCK ? 'Backend required' : 'Connecting to matchmaking'}</span>
        </header>
        {queue.error && <ErrorState title="Queue unavailable" message={queue.error} onRetry={queue.ready ? undefined : queue.retry} />}
        {queue.searching ? <Searching queue={queue} rating={user.ratings?.[MODES.find(mode => mode.id === queue.searching)?.category]} /> : <ModeGrid ratings={user.ratings} queue={queue} />}
      </section>
      <div className="arena-lobby-lower">
        <section className="arena-lobby-section" id="live-games" aria-labelledby="arena-live-title">
          <header className="arena-section-head"><h2 id="arena-live-title"><Eye /> Live games</h2>{live?.onlineCount != null && <span className="arena-section-meta"><span className="arena-presence" /> {live.onlineCount} online</span>}</header>
          {liveError ? <ErrorState title="Live games unavailable" message={liveError} onRetry={() => setRefresh(refresh + 1)} /> :
            live ? <LiveGames live={live.items} /> : <LoadingState label="Loading live games…" />}
        </section>
        <div className="arena-lobby-section arena-lobby-aside">
          <RecentForm history={history} name={name} />
          {(USE_MOCK || user.role === 'PLAYER') && <ChallengeCard />}
          {!USE_MOCK && user.role === 'PLAYER' && <LobbySocial key={user.id} challengeRevision={queue.challengeRevision} />}
        </div>
      </div>
    </div>
  )
}
