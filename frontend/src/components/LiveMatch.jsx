import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ChessBoard from './ChessBoard.jsx'
import styles from './LiveMatch.module.css'

function serverNow({ serverTs, receivedAt }, clientNow) {
  return (serverTs ?? clientNow) + Math.max(0, clientNow - (receivedAt ?? clientNow))
}

function useTicker(active) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    setNow(Date.now())
    if (!active) return
    const interval = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(interval)
  }, [active])
  return now
}

function showClock(ms) {
  const totalSeconds = ms < 10000 ? Math.floor(ms / 1000) : Math.ceil(ms / 1000)
  const main = `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
  return ms < 10000 ? `${main}.${Math.floor(ms / 100) % 10}` : main
}

function PlayerClock({ game, colour }) {
  const player = colour === 'w' ? game.white : game.black
  const running = game.clockRunning && game.turn === colour
  const now = useTicker(running)
  const left = Math.max(0, (game.clocks?.[colour] ?? 0) - (running ? serverNow(game, now) - game.serverTs : 0))
  return (
    <div className={styles.player}>
      <span className={colour === 'w' ? styles.whiteDot : styles.blackDot} aria-hidden="true" />
      <span className={styles.name}>
        <Link to={`/u/${player.username}`}>{player.username}</Link>
        {player.rating != null && <small>{player.rating}</small>}
      </span>
      <span className={[styles.clock, running && styles.active, left < 10000 && styles.low].filter(Boolean).join(' ')}
        aria-label={`${colour === 'w' ? 'White' : 'Black'} clock`}>{showClock(left)}</span>
    </div>
  )
}

export function Countdown({ date, game, children }) {
  const until = date ? new Date(date).getTime() : 0
  const now = useTicker(Boolean(until))
  return children(Math.max(0, Math.ceil((until - serverNow(game, now)) / 1000)))
}

export function lastSquares(game) {
  const uci = game.moves?.at(-1)?.uci
  return uci ? { from: uci.slice(0, 2), to: uci.slice(2, 4) } : null
}

export function BoardTable({ game, canMove = false, pending, move, flipped = false }) {
  const bottom = flipped ? 'b' : 'w'
  return (
    <section className={styles.table} aria-label="Board and clocks">
      <PlayerClock game={game} colour={bottom === 'w' ? 'b' : 'w'} />
      <ChessBoard fen={game.fen} orientation={flipped ? 'black' : 'white'} lastMove={lastSquares(game)}
        onMove={(uci, san, promotion) => move?.(uci, promotion)} readOnly={!canMove} pendingMove={pending} />
      <PlayerClock game={game} colour={bottom} />
    </section>
  )
}

export function MoveSheet({ moves = [] }) {
  if (!moves.length) return <p className={styles.hint}>White to open.</p>
  return (
    <div className={styles.moveSheet} tabIndex={0} aria-label="Move history">
      <table className="data">
        <thead><tr><th scope="col">Move</th><th scope="col">White</th><th scope="col">Black</th></tr></thead>
        <tbody>
          {Array.from({ length: Math.ceil(moves.length / 2) }, (_, row) => (
            <tr key={row}>
              <th scope="row">{row + 1}</th><td>{moves[row * 2].san}</td><td>{moves[row * 2 + 1]?.san ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Connection({ connection }) {
  const label = { connecting: 'Connecting', syncing: 'Syncing game', connected: 'Connected', offline: 'Disconnected' }[connection]
  return <span className={styles.connection} data-state={connection} role="status">{label}</span>
}
