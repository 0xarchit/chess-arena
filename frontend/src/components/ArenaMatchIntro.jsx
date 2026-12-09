import { useEffect, useState } from 'react'
import { Swords } from 'lucide-react'
import { PlayerAvatar } from './ArenaIdentity.jsx'

const INTRO_MS = 1800

export default function ArenaMatchIntro({ intro, game }) {
  const [dismissedAt, setDismissedAt] = useState(null)

  useEffect(() => {
    if (!intro?.receivedAt) return
    const remaining = INTRO_MS - (Date.now() - intro.receivedAt)
    const timer = window.setTimeout(() => setDismissedAt(intro.receivedAt), Math.max(0, remaining))
    return () => window.clearTimeout(timer)
  }, [intro?.receivedAt])

  if (!intro?.opponent || !game || dismissedAt === intro.receivedAt || Date.now() - intro.receivedAt > INTRO_MS) return null
  const white = intro.colour === 'w'
  const you = white ? game.white : game.black
  const opponent = intro.opponent

  return (
    <aside className="arena-match-intro" aria-label="Matched players">
      <div><PlayerAvatar name={you.username} /><span><strong>{you.username}</strong><small>{white ? 'White' : 'Black'}{you.rating != null && ` · ${you.rating}`}</small></span></div>
      <Swords size={20} aria-hidden="true" />
      <div><PlayerAvatar name={opponent.username} /><span><strong>{opponent.username}</strong><small>{white ? 'Black' : 'White'}{opponent.rating != null && ` · ${opponent.rating}`}</small></span></div>
    </aside>
  )
}
