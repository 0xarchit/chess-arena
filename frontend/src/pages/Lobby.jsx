import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bolt, Bot, Clock3, Eye, Link2, Radio, ShieldCheck, Timer, Users, X, Zap } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { gamesApi, usersApi } from '../api/endpoints.js'
import { ErrorState, LoadingState } from '../components/States.jsx'
import { LiveGamesPreview } from '../components/LiveGames.jsx'
import QuickMatchButton from '../components/QuickMatchButton.jsx'
import ActiveGames from '../components/ActiveGames.jsx'
import ChallengeCard from '../components/ChallengeCard.jsx'
import LobbySocial from '../components/LobbySocial.jsx'
import { ArenaMark, PlayerAvatar } from '../components/ArenaIdentity.jsx'
import useMatchQueue from '../hooks/useMatchQueue.js'
import { pollWhileVisible } from '../hooks/visiblePolling.js'
import { USE_MOCK } from '../api/client.js'

const MODES = [
  { id: '1+0', category: 'bullet', title: 'Bullet', icon: Zap, detail: '1 minute · no increment', tone: 'ember' },
  { id: '3+2', category: 'blitz', title: 'Blitz', icon: Bolt, detail: '3 minutes · +2 sec per move', tone: 'gold' },
  { id: '5+0', category: 'blitz', title: 'Blitz', icon: Timer, detail: '5 minutes · no increment', tone: 'lichen' },
  { id: '10+0', category: 'rapid', title: 'Rapid', icon: Clock3, detail: '10 minutes · no increment', tone: 'slate' },
]
const HERO_IMAGE = `${import.meta.env.BASE_URL}arena/arena-knight.jpg`
const timeLabel = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

function ArenaHero({ user, onFindMatch, searching }) {
  const admin = user.role !== 'PLAYER'
  return (
    <section className="arena-hero" aria-labelledby="arena-hero-title">
      <img src={HERO_IMAGE} alt="" width="1536" height="1024" fetchpriority="high" />
      <div className="arena-hero-copy">
        <h1 id="arena-hero-title">{admin ? 'Admin' : 'Player'} <em>lobby</em></h1>
        {admin ? <p>Review reports and follow live games.</p> : (
          <dl className="lobby-ratings" aria-label="Your ratings">
            {['bullet', 'blitz', 'rapid'].map(category => (
              <div key={category}><dt>{category}</dt><dd>{user.ratings?.[category] ?? '—'}</dd></div>
            ))}
          </dl>
        )}
        <div className="arena-hero-actions">
          {admin ? <Link className="btn primary arena-icon-copy" to="/admin"><ShieldCheck />Moderation</Link> : <>
            <QuickMatchButton onClick={onFindMatch} searching={searching} primary />
            <Link className="btn arena-icon-copy" to="/ai"><Bot />Challenge AI</Link>
          </>}
        </div>
      </div>
    </section>
  )
}

function ModeGrid({ ratings, onChoose, disabled }) {
  return (
    <div className="arena-mode-grid">
      {MODES.map(({ id, category, title, icon: Icon, detail, tone }) => (
        <button type="button" className="arena-mode" key={id} data-tone={tone}
          onClick={() => onChoose(id)} disabled={disabled} aria-label={`Find a rated ${id} ${title} match`}>
          <span className="arena-mode-head"><span className="arena-mode-icon"><Icon /></span><span className="arena-mode-rating">{ratings?.[category] ?? '—'} <span>rating</span></span></span>
          <span className="arena-mode-title"><strong>{id}</strong><span>{title}</span></span>
          <span className="arena-mode-foot"><span>{detail}</span><ArrowRight /></span>
        </button>
      ))}
    </div>
  )
}

function Searching({ queue, rating }) {
  const navigate = useNavigate()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])
  const elapsed = Math.max(0, Math.floor((now - (queue.since ?? now)) / 1000))
  const band = 100 + 50 * Math.floor(elapsed / 10)
  const mode = MODES.find(({ id }) => id === queue.searching)
  let status = 'Joining the matchmaking queue…'
  if (queue.since !== null) {
    if (queue.otherPlayers === 0) status = `No other players are queued for ${queue.searching} yet. Your search is open.`
    else if (queue.otherPlayers > 0) status = 'Waiting for a compatible opponent. Your rating range widens every 10 seconds.'
    else status = 'Waiting for another player in this format.'
  }

  return (
    <section className="arena-search" aria-label="Matchmaking">
      <div className="arena-search-emblem"><ArenaMark /></div>
      <div>
        <h3>Finding an opponent</h3>
        <p>{mode ? `${mode.title} ${mode.id}` : queue.searching} · Rated</p>
        {queue.since === null ? <LoadingState label={status} inline /> : <p className="arena-search-status" role="status">{status}</p>}
        <dl className="arena-search-details">
          <div><dt>Your rating</dt><dd>{rating ?? '—'}</dd></div>
          <div><dt>Elapsed</dt><dd>{timeLabel(elapsed)}</dd></div>
          <div><dt>Search range</dt><dd>±{band}</dd></div>
        </dl>
        <div className="arena-search-actions">
          <button className="btn danger" onClick={queue.cancel} type="button">Cancel Search</button>
          {(queue.otherPlayers === 0 || queue.suggestion || elapsed >= 60) && (
            <button className="btn ghost arena-icon-copy" type="button" onClick={async () => {
              if (await queue.cancel()) navigate('/ai')
            }}><Bot aria-hidden="true" />Play AI instead</button>
          )}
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
        {history === null ? <LoadingState label="Loading recent matches…" inline /> : !history.length ? <p>Completed matches will appear here.</p> : (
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
  const [liveRefreshing, setLiveRefreshing] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [history, setHistory] = useState(null)
  const [communityView, setCommunityView] = useState('friends')
  const pairing = useRef(null)
  const picker = useRef(null)
  const name = user.username

  function focusSearch() {
    pairing.current?.focus({ preventScroll: true })
    pairing.current?.scrollIntoView({ block: 'center' })
  }

  function findQuickMatch() {
    if (queue.searching) focusSearch()
    else picker.current?.showModal()
  }

  function chooseTimeControl(timeControl) {
    picker.current?.close()
    focusSearch()
    void queue.start(timeControl)
  }

  useEffect(() => pollWhileVisible(async signal => {
      setLiveRefreshing(true)
      try {
        const data = await gamesApi.live(signal)
        if (!signal.aborted) {
          setLive(data)
          setLiveError('')
        }
      } catch (error) {
        if (error.retryAfterMs) return error.retryAfterMs
        if (!signal.aborted) setLiveError(error.message)
      } finally {
        if (!signal.aborted) setLiveRefreshing(false)
      }
      return true
  }, 15000), [queue.ready, refresh])

  useEffect(() => {
    if (user.role !== 'PLAYER') return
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
  }, [name, user.role])

  return (
    <div className="arena-lobby">
      <ArenaHero user={user} onFindMatch={findQuickMatch} searching={queue.searching} />
      {!USE_MOCK && user.role === 'PLAYER' && <ActiveGames key={user.id} />}
      {user.role === 'PLAYER' && <section id="quick-pair" ref={pairing} tabIndex={-1} className="arena-lobby-section" aria-labelledby="quick-pair-title">
        <header className="arena-section-head">
          <h2 id="quick-pair-title">Quick pairing</h2>
          <span className="arena-section-meta">{queue.ready || USE_MOCK
            ? <><Radio size={15} aria-hidden="true" />{queue.ready ? 'Rated matchmaking' : 'Backend required'}</>
            : (!queue.error && <LoadingState label="Connecting to matchmaking…" inline />)}</span>
        </header>
        {queue.error && <ErrorState title="Queue unavailable" message={queue.error} onRetry={queue.ready || USE_MOCK ? undefined : queue.retry} />}
        {queue.searching ? <Searching queue={queue} rating={user.ratings?.[MODES.find(mode => mode.id === queue.searching)?.category]} /> :
          <ModeGrid ratings={user.ratings} onChoose={queue.start} disabled={!queue.ready} />}
      </section>}
      {user.role === 'PLAYER' && (
        <dialog id="match-time-controls" className="arena-dialog arena-format-dialog" ref={picker} aria-labelledby="format-picker-title">
          <header className="arena-dialog-head">
            <h2 id="format-picker-title">Choose a time control</h2>
            <button type="button" className="arena-icon-button" aria-label="Close time controls"
              onClick={() => picker.current?.close()}><X aria-hidden="true" /></button>
          </header>
          <p>Select a clock to join its rated queue.</p>
          <ModeGrid ratings={user.ratings} onChoose={chooseTimeControl} />
        </dialog>
      )}
      <div className="arena-lobby-activity" data-many-games={(live?.items.length ?? 0) > 1}>
        <section className="arena-lobby-section arena-watch-panel" id="live-games" aria-labelledby="arena-live-title">
          <header className="arena-section-head"><h2 id="arena-live-title"><Eye /> Live games</h2>{live?.onlineCount != null && <span className="arena-section-meta"><span className="arena-presence" /> {live.onlineCount} online</span>}</header>
          {liveError && <ErrorState title="Live games unavailable" message={liveError} onRetry={() => setRefresh(refresh + 1)} />}
          {live ? <LiveGamesPreview listing={live} onFindMatch={user.role === 'PLAYER' ? findQuickMatch : undefined}
            searching={queue.searching} refreshing={liveRefreshing} /> : (!liveError && <LoadingState label="Loading live games…" />)}
        </section>
        {user.role === 'PLAYER' && <RecentForm history={history} name={name} />}
      </div>
      {!USE_MOCK && user.role === 'PLAYER' && (
        <div className="arena-community">
          <header className="arena-community-heading">
            <h2 id="arena-social-title">Friends and challenges</h2>
            <div className="arena-community-switch" role="group" aria-label="Community tools">
              <button type="button" aria-pressed={communityView === 'friends'} aria-controls="lobby-friends"
                onClick={() => setCommunityView('friends')}><Users aria-hidden="true" />Activity</button>
              <button type="button" aria-pressed={communityView === 'link'} aria-controls="lobby-invite"
                onClick={() => setCommunityView('link')}><Link2 aria-hidden="true" />Invite by link</button>
            </div>
          </header>
          <div id="lobby-friends" hidden={communityView !== 'friends'}>
            <LobbySocial key={user.id} socialUpdate={queue.socialUpdate} />
          </div>
          <div id="lobby-invite" hidden={communityView !== 'link'}><ChallengeCard /></div>
        </div>
      )}
      {USE_MOCK && <div className="arena-community"><ChallengeCard /></div>}
    </div>
  )
}
