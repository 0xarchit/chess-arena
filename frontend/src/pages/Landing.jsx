import { ChartNoAxesColumnIncreasing, Cpu, Swords } from 'lucide-react'
import { Link } from 'react-router-dom'

const features = [
  { title: 'Rated matches', description: 'Find an opponent and play bullet, blitz, or rapid.', Icon: Swords },
  { title: 'Play vs Stockfish', description: 'Pick from eight levels and practice at your own pace.', Icon: Cpu },
  { title: 'Review your games', description: 'Replay moves, see where the evaluation shifted, and study better lines.', Icon: ChartNoAxesColumnIncreasing },
]

export default function Landing() {
  return (
    <div className="arena-landing">
      <section className="arena-hero">
        <img src={`${import.meta.env.BASE_URL}arena/arena-knight.jpg`} alt="" fetchPriority="high" />
        <div className="arena-hero-copy">
          <h1>Chess Arena</h1>
          <p>Play live rated chess or take on Stockfish. Review the moves that decided the game.</p>
          <div className="arena-hero-actions">
            <Link className="btn primary" to="/signup">Create an account</Link>
            <Link className="btn" to="/login">Player sign-in</Link>
          </div>
        </div>
      </section>
      <ul className="arena-landing-features" aria-label="Ways to play">
        {features.map(({ title, description, Icon }) => (
          <li key={title}>
            <Icon aria-hidden="true" />
            <h2>{title}</h2>
            <p>{description}</p>
          </li>
        ))}
      </ul>
      <div className="arena-landing-links">
        <Link to="/leaderboard">View leaderboard</Link>
        <Link to="/admin/login">Admin sign-in</Link>
      </div>
    </div>
  )
}
