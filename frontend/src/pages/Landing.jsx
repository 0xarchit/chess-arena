import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, Cpu, Swords, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { gamesApi } from '../api/endpoints.js'
import { ArenaMark } from '../components/ArenaIdentity.jsx'
import { LiveGamesPreview } from '../components/LiveGames.jsx'
import { LoadingState } from '../components/States.jsx'
import { RivalPortrait } from '../components/task3/StudyIdentity.jsx'
import { pollWhileVisible } from '../hooks/visiblePolling.js'
import BoardShowcase from '../landing/BoardShowcase.jsx'
import FloatingKnight from '../landing/FloatingKnight.jsx'
import OpeningStudy from '../landing/OpeningStudy.jsx'
import '../styles/landing.css'

const formats = [
  { label: 'Bullet', time: '1 + 0' }, { label: 'Blitz', time: '3 + 2' },
  { label: 'Blitz', time: '5 + 0' }, { label: 'Rapid', time: '10 + 0' },
]

function LandingLiveGames() {
  const section = useRef(null)
  const [live, setLive] = useState()
  const [refreshing, setRefreshing] = useState(false)
  const [liveError, setLiveError] = useState(false)

  useEffect(() => {
    function startPolling() {
      return pollWhileVisible(async signal => {
        setRefreshing(true)
        try {
          const data = await gamesApi.live(signal)
          if (!signal.aborted) { setLive(data); setLiveError(false) }
        } catch (error) {
          if (error.retryAfterMs) return error.retryAfterMs
          if (!signal.aborted) setLiveError(true)
        } finally {
          if (!signal.aborted) setRefreshing(false)
        }
        return true
      }, 15000)
    }

    if (!window.IntersectionObserver) return startPolling()

    let stopPolling
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        stopPolling ??= startPolling()
      } else {
        stopPolling?.()
        stopPolling = undefined
        setRefreshing(false)
      }
    }, { rootMargin: '160px 0px' })
    observer.observe(section.current)
    return () => {
      observer.disconnect()
      stopPolling?.()
    }
  }, [])

  return (
    <section id="live-games" ref={section} className="landing-live" aria-labelledby="landing-live-title">
      <header className="landing-section-head">
        <h2 id="landing-live-title">Watch live games</h2>
        {live?.onlineCount != null && <span className="landing-online"><span className="arena-presence" /> {live.onlineCount} online</span>}
      </header>
      {!live && !liveError && <LoadingState label="Loading live games…" />}
      {liveError && <p className="landing-live-status" role="status">Live games are temporarily unavailable.</p>}
      {live && <LiveGamesPreview listing={live} refreshing={refreshing} />}
    </section>
  )
}

export default function Landing() {
  const landing = useRef(null)

  useEffect(() => {
    if (!window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue
        target.classList.add('landing-revealed')
        observer.unobserve(target)
      }
    })

    landing.current.querySelectorAll(
      '.landing-section-head, .landing-mode, .landing-study-copy, .landing-review-copy, .landing-join-copy',
    )
      .forEach(target => observer.observe(target))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="landing" ref={landing}>
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-wrap landing-hero-layout">
          <div className="landing-intro">
            <h1 id="landing-title">Chess <em>Arena</em></h1>
            <p>Play live rated chess, take on Stockfish, and revisit the moves that decided your game.</p>
            <div className="landing-actions">
              <Link className="landing-primary" to="/signup">Create an account <ArrowUpRight aria-hidden="true" /></Link>
              <a className="landing-text-link" href="#opening-study">Explore an opening <ArrowDown aria-hidden="true" /></a>
            </div>
          </div>
          <BoardShowcase />
        </div>
      </section>
      <div className="landing-formats">
        <div className="landing-wrap landing-format-inner">
          <div className="landing-format-title"><Timer aria-hidden="true" /><span>Time controls<small>Minutes + increment in seconds</small></span></div>
          <dl>{formats.map(({ label, time }) => (
            <div key={time}><dt>{label}</dt><dd>{time}</dd></div>
          ))}</dl>
        </div>
      </div>
      <div className="landing-wrap">
        <section id="play-modes" className="landing-modes" aria-labelledby="landing-modes-title">
          <header className="landing-section-head">
            <h2 id="landing-modes-title">Ways to play</h2>
            <Link className="landing-text-link" to="/leaderboard">Leaderboard <ArrowUpRight aria-hidden="true" /></Link>
          </header>
          <div className="landing-modes-grid">
            <article className="landing-mode landing-mode-human">
              <img src={`${import.meta.env.BASE_URL}arena/arena-knight.jpg`} alt="" loading="lazy" width="1536" height="1024" />
              <div className="landing-mode-copy">
                <Swords className="landing-mode-icon" aria-hidden="true" />
                <h3>Rated matches</h3>
                <p>Find a player near your rating, or challenge a friend to a match.</p>
                <Link to="/login">Find a match <ArrowRight aria-hidden="true" /></Link>
              </div>
            </article>
            <article className="landing-mode landing-mode-engine">
              <div className="landing-engine-art"><RivalPortrait level={6} /></div>
              <div className="landing-mode-copy">
                <Cpu className="landing-mode-icon" aria-hidden="true" />
                <h3>Play Stockfish</h3>
                <p>Practise against eight engine levels. Every AI game is unrated.</p>
                <Link to="/ai">Choose an opponent <ArrowRight aria-hidden="true" /></Link>
              </div>
            </article>
          </div>
        </section>
        <OpeningStudy />
        <section className="landing-review" aria-labelledby="landing-review-title">
          <FloatingKnight />
          <div className="landing-review-copy">
            <h2 id="landing-review-title">See what decided <em>the game.</em></h2>
            <p>Replay your matches with Stockfish evaluations, then practise the positions where you missed a better move.</p>
            <Link className="landing-text-link" to="/ai?practice=puzzles">Practise your positions <ArrowUpRight aria-hidden="true" /></Link>
          </div>
        </section>
        <LandingLiveGames />
        <section className="landing-join" aria-labelledby="landing-join-title">
          <div className="landing-join-copy">
            <h2 id="landing-join-title">Ready to play?</h2>
            <p>Take a seat, choose a clock, and make your first move.</p>
          </div>
          <Link className="landing-primary" to="/signup">Join the arena <ArrowUpRight aria-hidden="true" /></Link>
        </section>
        <footer className="landing-footer">
          <a href="#landing-title" aria-label="Chess Arena, back to top"><ArenaMark /> Chess Arena</a>
          <nav aria-label="Account links"><Link to="/login">Player sign-in</Link><Link to="/admin/login">Admin sign-in</Link></nav>
        </footer>
      </div>
    </div>
  )
}
