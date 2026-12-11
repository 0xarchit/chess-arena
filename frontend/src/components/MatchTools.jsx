import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gamesApi } from '../api/endpoints.js'
import { useChessSoundPreference } from '../hooks/chessSounds.js'
import { LoadingState } from './States.jsx'
import styles from './LiveMatch.module.css'

const storageKey = 'arena:match-board'
const themes = [
  ['olive', 'Olive'],
  ['walnut', 'Walnut'],
  ['slate', 'Slate'],
]
const defaults = { theme: 'olive', showCoordinates: true, showHints: true, showLastMove: true }
const switches = [
  ['showCoordinates', 'Coordinates'],
  ['showHints', 'Legal-move hints'],
  ['showLastMove', 'Highlight last move'],
]

function loadBoardSettings() {
  try {
    const settings = JSON.parse(window.localStorage.getItem(storageKey))
    if (!settings || !themes.some(([id]) => id === settings.theme)) return defaults
    return {
      theme: settings.theme,
      ...Object.fromEntries(switches.map(([key]) => [key, typeof settings[key] === 'boolean' ? settings[key] : defaults[key]])),
    }
  } catch {
    return defaults
  }
}

export function useBoardSettings() {
  const [settings, setSettings] = useState(loadBoardSettings)
  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(settings))
    } catch {
      // Browser storage may be unavailable in private or embedded contexts.
    }
  }, [settings])
  return [settings, setSettings]
}

export function BoardTools({ settings, setSettings, onFlip }) {
  const [soundEnabled, setSoundEnabled] = useChessSoundPreference()
  return (
    <div className={styles.boardTools} aria-label="Board controls">
      <button className="btn ghost" type="button" onClick={onFlip}>Flip board</button>
      <details className={styles.display} onKeyDown={(event) => {
        if (event.key !== 'Escape' || !event.currentTarget.open) return
        event.stopPropagation()
        event.currentTarget.open = false
        event.currentTarget.querySelector('summary').focus()
      }}>
        <summary>Display</summary>
        <div className={styles.displayOptions}>
          <label className={styles.themeField}>
            Board colors
            <select value={settings.theme}
              onChange={(event) => setSettings({ ...settings, theme: event.target.value })}>
              {themes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          {switches.map(([key, label]) => (
            <label key={key} className={styles.switchField}>
              <input type="checkbox" checked={settings[key]}
                onChange={(event) => setSettings({ ...settings, [key]: event.target.checked })} />
              {label}
            </label>
          ))}
          <label className={styles.switchField}>
            <input type="checkbox" checked={soundEnabled} onChange={event => setSoundEnabled(event.target.checked)} />
            Game sounds
          </label>
        </div>
      </details>
    </div>
  )
}

function useShareLink(to) {
  const [feedback, setFeedback] = useState('')
  const [manual, setManual] = useState(false)
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  const url = new URL(`${base}${to}`, window.location.origin).href

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setManual(false)
      setFeedback('Watch link copied.')
    } catch {
      setManual(true)
      setFeedback('Select the watch link to copy it.')
    }
  }
  return { copy, feedback, manual, url }
}

export function SpectatorSettings({ id, visibility, onChange }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  if (typeof visibility?.optedIn !== 'boolean') return null

  async function save(allowed) {
    setPending(true)
    setError('')
    try {
      onChange(await gamesApi.visibility(id, allowed))
    } catch (error) {
      setError(error.message)
    } finally {
      setPending(false)
    }
  }

  const summary = visibility.public ? 'Public · Anyone can watch' : visibility.optedIn
    ? 'Private · Waiting for your opponent' : 'Private · Both players must allow spectators'
  return (
    <div className={styles.spectatorSettings}>
      <label className={styles.switchField}>
        <input type="checkbox" checked={visibility.optedIn} disabled={pending}
          onChange={event => void save(event.target.checked)} />
        Allow spectators
        {pending && <LoadingState label="Updating spectator access…" inline />}
      </label>
      <p className={styles.inlineStatus} role="status">{summary}</p>
      {error && <p className={styles.notice} role="alert">{error}</p>}
    </div>
  )
}

export function GameLinks({ id, final, canReview, spectator, status, visibility, onVisibility }) {
  const path = `/watch/${encodeURIComponent(id)}`
  const share = useShareLink(path)
  const [download, setDownload] = useState({ pending: false, error: '' })
  const usePgn = final && status !== 'ABORTED'

  async function savePgn() {
    setDownload({ pending: true, error: '' })
    try {
      const { pgn, filename } = await gamesApi.pgn(id)
      const file = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }))
      const anchor = document.createElement('a')
      anchor.href = file
      anchor.download = filename
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(file), 1000)
      setDownload({ pending: false, error: '' })
    } catch (error) {
      setDownload({ pending: false, error: error.message || 'Could not download the game.' })
    }
  }

  return (
    <section className={styles.panel} aria-label="Game links">
      <div className={styles.panelHeader}><h2>Game links</h2></div>
      {!spectator && <SpectatorSettings id={id} visibility={visibility} onChange={onVisibility} />}
      <div className={styles.actions}>
        {visibility?.public && <button className="btn" type="button" onClick={() => void share.copy()}>Copy watch link</button>}
        {!spectator && visibility?.public && <Link className="btn ghost" to={path} target="_blank" rel="noopener">Open watch view</Link>}
        {canReview && <Link className="btn ghost" to={`/review/${id}`}>Review game</Link>}
        {usePgn && (
          <button className="btn ghost" type="button" disabled={download.pending} onClick={() => void savePgn()}>
            Download PGN {download.pending && <LoadingState label="Downloading PGN…" inline />}
          </button>
        )}
      </div>
      {visibility?.public && share.feedback && <p className={styles.inlineStatus} role="status">{share.feedback}</p>}
      {visibility?.public && share.manual && (
        <input className={styles.shareUrl} aria-label="Watch link" value={share.url}
          onFocus={(event) => event.target.select()} readOnly />
      )}
      {download.error && <p className={styles.notice} role="alert">{download.error}</p>}
    </section>
  )
}
