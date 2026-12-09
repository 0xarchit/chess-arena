import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ArenaMark } from './ArenaIdentity.jsx'

const art = `${import.meta.env.BASE_URL}arena/arena-knight.jpg`

export default function ArenaAuth({ title, description, related, children }) {
  return (
    <div className="arena-auth">
      <div className="arena-auth-art" aria-hidden="true">
        <img src={art} width="1536" height="1024" alt="" />
        <ArenaMark />
      </div>
      <section className="arena-auth-content">
        <Link className="arena-auth-back arena-icon-copy" to="/leaderboard"><ArrowLeft /> View leaderboard</Link>
        <div className="arena-auth-heading"><h1>{title}</h1><p>{description}</p></div>
        {children}
        {related && <p className="arena-auth-related">{related}</p>}
      </section>
    </div>
  )
}
