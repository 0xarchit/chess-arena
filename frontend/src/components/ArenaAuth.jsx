import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ArenaMark } from './ArenaIdentity.jsx'
import { RivalPortrait } from './task3/StudyIdentity.jsx'

const art = `${import.meta.env.BASE_URL}arena/arena-knight.jpg`

export default function ArenaAuth({ title, description, related, children, admin = false }) {
  return (
    <div className="arena-auth">
      <div className="arena-auth-art" aria-hidden="true">
        {admin ? <RivalPortrait level={4} /> : <img src={art} width="1536" height="1024" alt="" />}
        <div className="arena-auth-imprint"><ArenaMark /><span>Chess <em>Arena</em></span></div>
      </div>
      <section className="arena-auth-content">
        <Link className="arena-auth-back arena-icon-copy" to="/"><ArrowLeft aria-hidden="true" /> Back to arena</Link>
        <div className="arena-auth-heading"><h1>{title}</h1><p>{description}</p></div>
        {children}
        {related && <p className="arena-auth-related">{related}</p>}
      </section>
    </div>
  )
}
