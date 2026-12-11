import { useEffect, useState } from 'react'
import { Check, Circle, Copy, Hourglass, Link2, Shuffle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { USE_MOCK } from '../api/client.js'
import { useToast } from './Toast.jsx'
import { LoadingState } from './States.jsx'
import { challengesApi } from '../api/endpoints.js'
import { pollWhileVisible } from '../hooks/visiblePolling.js'
import '../styles/career.css'

const TIME_CONTROLS = [['1+0', 'Bullet'], ['3+2', 'Blitz'], ['5+0', 'Blitz'], ['10+0', 'Rapid']]
const COLOURS = [
  { id: 'random', label: 'Random' },
  { id: 'w', label: 'White' },
  { id: 'b', label: 'Black' },
]

export default function ChallengeCard({ opponent, onCreated }) {
  const toast = useToast()
  const navigate = useNavigate()
  const [timeControl, setTimeControl] = useState('3+2')
  const [colour, setColour] = useState('random')
  const [rated, setRated] = useState(true)
  const [pending, setPending] = useState(false)
  const [invite, setInvite] = useState(null)
  const [status, setStatus] = useState('')
  const inviteUrl = invite && new URL(invite.invitePath || `/join/${invite.token}`, window.location.origin).href
  const titleId = opponent ? 'direct-challenge-title' : 'invite-title'
  const closed = status === 'expired' || status === 'closed'

  useEffect(() => {
    if (!invite || USE_MOCK || closed) return
    return pollWhileVisible(async signal => {
      if (invite.expiresAt && Date.now() >= +new Date(invite.expiresAt)) {
        setStatus('expired')
        return false
      }
      try {
        const challenge = await challengesApi.inspect(invite.token, { signal })
        if (!signal.aborted && challenge.gameId) {
          navigate(`/game/${challenge.gameId}`)
          return false
        }
      } catch (error) {
        if (signal.aborted) return false
        if (['CHALLENGE_EXPIRED', 'NOT_FOUND'].includes(error.code)) {
          setStatus('expired')
          return false
        }
        if (error.code === 'CHALLENGE_CLOSED') {
          setStatus('closed')
          return false
        }
        if (error.retryAfterMs) return error.retryAfterMs
      }
      return true
    }, 2500)
  }, [invite, navigate, closed])

  async function createChallenge() {
    setPending(true)
    try {
      const challenge = await challengesApi.create({ timeControl, rated, colour, to: opponent?.username })
      if (opponent) {
        toast.success(`Challenge sent to ${opponent.username}.`)
        onCreated?.()
      } else {
        setStatus('')
        setInvite(challenge)
        toast.success('Invitation link created. Share it with a friend.')
      }
    } catch (err) {
      toast.error(err.message || 'Could not create the challenge.')
    } finally {
      setPending(false)
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setStatus('copied')
      toast.success('Invitation link copied to clipboard.')
    } catch {
      toast.info('Select the link and copy it manually.')
    }
  }

  return (
    <section className="career-panel career-challenge" aria-labelledby={titleId}>
      <h2 id={titleId}><Link2 aria-hidden="true" /> {opponent ? `Challenge ${opponent.username}` : 'Challenge a friend'}</h2>
      {!inviteUrl && <>
      <fieldset className="ch-fieldset" disabled={pending}>
        <legend>Time control</legend>
        <div className="career-choices">
          {TIME_CONTROLS.map(([time, name]) => (
            <button key={time} type="button" aria-pressed={timeControl === time} onClick={() => setTimeControl(time)}>
              <strong>{time}</strong><small>{name}</small>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="ch-fieldset" disabled={pending}>
        <legend>Your colour</legend>
        <div className="ch-colours">
          {COLOURS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`ch-colour ${colour === c.id ? 'active' : ''}`}
              onClick={() => setColour(c.id)}
              disabled={pending}
              aria-pressed={colour === c.id}
            >
              {c.id === 'random' ? <Shuffle aria-hidden="true" /> : <Circle aria-hidden="true" fill={c.id === 'w' ? 'ivory' : '#211f1a'} />}
              {c.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="ch-switch">
        <input
          type="checkbox"
          checked={rated}
          onChange={(e) => setRated(e.target.checked)}
          disabled={pending}
        />
        <span>Rated game</span>
        <small>{rated ? 'affects ratings' : 'casual'}</small>
      </label>
      </>}
      {!inviteUrl ? (
        <button
          className="btn primary block"
          onClick={createChallenge}
          disabled={pending}
          type="button"
        >
          {opponent ? 'Send challenge' : 'Create invitation link'}
          {pending && <LoadingState label="Creating challenge…" inline />}
        </button>
      ) : (
        <div className="invite-box">
          <p className="career-invite-status" role="status">
            <Hourglass aria-hidden="true" /> {status === 'expired' ? 'This invitation expired.' : status === 'closed' ? 'This invitation was closed.' : 'Waiting for your friend'}
          </p>
          {!closed && (
          <input
            readOnly
            value={inviteUrl}
            onFocus={(e) => e.target.select()}
            aria-label="Invitation link"
          />
          )}
          <div className="invite-actions">
            {!closed && <button className="btn career-download" onClick={copyLink} type="button">
              {status === 'copied' ? <><Check aria-hidden="true" /> Copied</> : <><Copy aria-hidden="true" /> Copy link</>}
            </button>}
            <button
              className="btn ghost"
              onClick={() => setInvite(null)}
              type="button"
            >
              New invitation
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
