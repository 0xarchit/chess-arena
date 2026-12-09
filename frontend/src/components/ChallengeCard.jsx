import { useState } from 'react'
import { useToast } from './Toast.jsx'
import { challengesApi } from '../api/endpoints.js'

const TIME_CONTROLS = ['1+0', '3+2', '5+0', '10+0']
const COLOURS = [
  { id: 'random', label: 'Random' },
  { id: 'w', label: 'White' },
  { id: 'b', label: 'Black' },
]

/**
 * P1: rated/casual challenge creation with time control and colour, plus a
 * copyable invitation link. Acceptance contract: POST /challenges/:token/accept
 * (to be confirmed with the backend owner).
 */
export default function ChallengeCard() {
  const toast = useToast()
  const [timeControl, setTimeControl] = useState('3+2')
  const [colour, setColour] = useState('random')
  const [rated, setRated] = useState(true)
  const [pending, setPending] = useState(false)
  const [inviteUrl, setInviteUrl] = useState('')

  async function createChallenge() {
    setPending(true)
    try {
      const { token } = await challengesApi.create({ timeControl, rated, colour })
      const url = `${window.location.origin}/join/${token}`
      setInviteUrl(url)
      toast.success('Invitation link created — share it with a friend.')
    } catch (err) {
      toast.error(err.message || 'Could not create the challenge.')
    } finally {
      setPending(false)
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      toast.success('Invitation link copied to clipboard.')
    } catch {
      toast.info('Copy failed — select the link and copy manually.')
    }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Challenge a friend</h2>
      <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>
        Send an invitation link — the game starts when they accept.
      </p>

      <div className="field">
        <label htmlFor="ch-tc">Time control</label>
        <select
          id="ch-tc"
          value={timeControl}
          onChange={(e) => setTimeControl(e.target.value)}
          disabled={pending}
        >
          {TIME_CONTROLS.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      <fieldset className="ch-fieldset">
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
              <span aria-hidden="true">
                {c.id === 'w' ? '♔' : c.id === 'b' ? '♚' : '⚄'}
              </span>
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

      {!inviteUrl ? (
        <button
          className="btn primary block"
          onClick={createChallenge}
          disabled={pending}
          type="button"
          style={{ marginTop: '0.9rem' }}
        >
          {pending ? 'Creating…' : 'Create invitation link'}
        </button>
      ) : (
        <div className="invite-box">
          <input
            readOnly
            value={inviteUrl}
            onFocus={(e) => e.target.select()}
            aria-label="Invitation link"
          />
          <div className="invite-actions">
            <button className="btn" onClick={copyLink} type="button">
              Copy link
            </button>
            <button
              className="btn ghost"
              onClick={() => setInviteUrl('')}
              type="button"
            >
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
