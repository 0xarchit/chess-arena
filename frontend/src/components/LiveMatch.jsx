import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chess } from 'chess.js'
import ChessBoard from './ChessBoard.jsx'
import ChessPiece from './ChessPiece.jsx'
import { LoadingState } from './States.jsx'
import { playChessSound } from '../hooks/chessSounds.js'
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

function PlayerClock({ game, colour, connected, captures }) {
  const player = colour === 'w' ? game.white : game.black
  const running = game.clockRunning && game.turn === colour
  const now = useTicker(running)
  const left = Math.max(0, (game.clocks?.[colour] ?? 0) - (running ? serverNow(game, now) - game.serverTs : 0))
  const alerted = useRef(false)
  useEffect(() => {
    if (left >= 10000) alerted.current = false
    if (left <= 0 || left >= 10000 || colour !== game.colour || !running || alerted.current) return
    alerted.current = true
    playChessSound('low')
  }, [left, running, colour, game.colour])
  return (
    <div className={styles.player} data-turn={game.status === 'ACTIVE' && game.turn === colour}>
      <span className={colour === 'w' ? styles.whiteDot : styles.blackDot} aria-hidden="true" />
      <div className={styles.identity}>
        <div className={styles.name}>
          <Link to={`/u/${encodeURIComponent(player.username)}`}>{player.username}</Link>
          {player.rating != null && <small>{player.rating}</small>}
        </div>
        <div className={styles.playerNote}>
          {colour === 'w' ? 'White' : 'Black'}
          {colour === game.colour && ' · You'}
          {connected === false && ' · Offline'}
        </div>
      </div>
      {captures.length > 0 && (
        <div className={styles.captured} aria-label={`Captured pieces: ${captures.map(type => pieceNames[type]).join(', ')}`}>
          {captures.map((type, index) => (
            <span key={index}><ChessPiece type={type} color={colour === 'w' ? 'b' : 'w'} /></span>
          ))}
        </div>
      )}
      <span className={[styles.clock, running && styles.active, left < 10000 && styles.low].filter(Boolean).join(' ')}
        role="timer" aria-label={`${colour === 'w' ? 'White' : 'Black'} clock`}>{showClock(left)}</span>
    </div>
  )
}

export function Countdown({ date, game, children }) {
  const until = date ? new Date(date).getTime() : 0
  const now = useTicker(Boolean(until))
  return children(Math.max(0, Math.ceil((until - serverNow(game, now)) / 1000)))
}

const pieceNames = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' }
function capturedThrough(initialFen, moves, ply) {
  const out = { w: [], b: [] }
  try {
    const board = new Chess(initialFen)
    for (const entry of moves.slice(0, ply)) {
      const move = board.move(entry.san ?? entry.uci)
      if (move.captured) out[move.color].push(move.captured)
    }
  } catch {
    // A partial snapshot can still show its authoritative board position.
  }
  return out
}

export function BoardTable({ game, position, settings, canMove = false, pending, move, flipped = false, animationKey, premove }) {
  const bottom = flipped ? 'b' : 'w'
  const top = bottom === 'w' ? 'b' : 'w'
  const presence = (side) => game.colour && side !== game.colour ? game.opponentConnected : undefined
  const captured = useMemo(() => capturedThrough(game.initialFen, game.moves, position.ply),
    [game.initialFen, game.moves, position.ply])
  return (
    <section className={styles.table} aria-label={position.viewingHistory ? 'Position replay and live clocks' : 'Board and clocks'}>
      <PlayerClock game={game} colour={top} connected={presence(top)} captures={captured[top]} />
      <ChessBoard {...settings} fen={position.fen} orientation={flipped ? 'black' : 'white'} lastMove={position.lastMove}
        onMove={(uci, _san, promotion) => move(uci, promotion)} readOnly={!canMove} pendingMove={pending}
        {...premove}
        animationKey={animationKey} optimistic={canMove} enableSounds={!position.viewingHistory} />
      <PlayerClock game={game} colour={bottom} connected={presence(bottom)} captures={captured[bottom]} />
    </section>
  )
}

export function Connection({ connection }) {
  const label = { connecting: 'Connecting', syncing: 'Syncing game', connected: 'Connected', offline: 'Disconnected' }[connection]
  if (connection === 'connecting' || connection === 'syncing') return <LoadingState label={label} inline />
  return <span className={styles.connection} data-state={connection} role="status">{label}</span>
}
