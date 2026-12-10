import { ArrowDown, ArrowRight, ArrowUpRight, Cpu, Swords, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ArenaMark } from '../components/ArenaIdentity.jsx'
import { RivalPortrait } from '../components/task3/StudyIdentity.jsx'
import BoardShowcase from '../landing/BoardShowcase.jsx'
import OpeningStudy from '../landing/OpeningStudy.jsx'
import '../styles/landing.css'

const formats = [
  { label: 'Bullet', time: '1 + 0' }, { label: 'Blitz', time: '3 + 2' },
  { label: 'Blitz', time: '5 + 0' }, { label: 'Rapid', time: '10 + 0' },
]

export default function Landing() {
  return (
    <div className="landing">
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
        <footer className="landing-footer">
          <a href="#landing-title" aria-label="Chess Arena, back to top"><ArenaMark /> Chess Arena</a>
          <nav aria-label="Account links"><Link to="/login">Player sign-in</Link><Link to="/admin/login">Admin sign-in</Link></nav>
        </footer>
      </div>
    </div>
  )
}
