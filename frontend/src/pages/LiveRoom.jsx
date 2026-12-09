import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { post } from '../api/client.js'
import { BoardTable, Connection, Countdown, MoveSheet } from '../components/LiveMatch.jsx'
import { ErrorState, LoadingState } from '../components/States.jsx'
import useLiveRoom from '../hooks/useLiveRoom.js'
import styles from '../components/LiveMatch.module.css'

const finalStatuses = ['FINISHED', 'ABORTED', 'VOIDED']
const reasons = {
  TIMEOUT: 'Time expired', RESIGN: 'Resignation', CHECKMATE: 'Checkmate', STALEMATE: 'Stalemate',
  REPETITION: 'Threefold repetition', FIFTY_MOVE: 'Fifty-move rule', INSUFFICIENT: 'Insufficient material',
  AGREEMENT: 'Draw by agreement', DISCONNECT: 'Opponent disconnected', ABORT: 'Aborted',
}
const escape = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }
const chatText = text => text.replace(/&(amp|lt|gt|quot|#39);/g, part => escape[part])
const statusLabel = { ACTIVE: 'In play', WAITING: 'Waiting for players', FINISHED: 'Finished', ABORTED: 'Aborted', VOIDED: 'Voided' }

function GameResult({ game, retry, pending, connection, error }) {
  const dialog = useRef(null)
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    if (!dismissed && !dialog.current.open) dialog.current.showModal()
  }, [dismissed])
  const canRematch = game.status !== 'VOIDED' && connection === 'connected'
  const ownId = (game.colour === 'w' ? game.white : game.black).id
  const sent = game.requestedBy?.includes(ownId)
  const delta = game.status === 'FINISHED' ? game.ratingDelta?.[game.colour] : null
  const who = game.result === '1-0' ? 'w' : game.result === '0-1' ? 'b' : null
  const title = game.status === 'VOIDED' ? 'Game voided'
    : game.status === 'ABORTED' ? 'Game aborted'
      : who ? who === game.colour ? 'You won' : 'You lost' : 'Draw'
  return (
    <>
      {dismissed && <button className="btn" type="button" onClick={() => setDismissed(false)}>Show result</button>}
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="live-result-title" onClose={() => setDismissed(true)}>
        <h2 id="live-result-title">{title}</h2>
        <p>{reasons[game.reason] ?? game.status}{delta != null && ` · Rating ${delta >= 0 ? '+' : ''}${delta}`}</p>
        {error && <p className={styles.notice} role="alert">{error}</p>}
        <div className={styles.actions}>
          {game.status === 'FINISHED' && <Link className="btn primary" to={`/review/${game.id}`}>Review game</Link>}
          {canRematch && (
            <button className="btn" type="button" disabled={pending || sent} onClick={() => void retry()}>
              {sent ? 'Rematch requested' : game.requestedBy?.length ? 'Accept rematch' : 'Rematch'}
            </button>
          )}
          <button className="btn ghost" type="button" onClick={() => dialog.current.close()}>Close</button>
        </div>
      </dialog>
    </>
  )
}

function Chat({ game, command, disabled }) {
  const [draft, setDraft] = useState('')
  const enabled = !disabled && !game.chatDisabled && game.status === 'ACTIVE'
  const list = useRef(null)
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [game.chat?.length])
  async function submit(event) {
    event.preventDefault()
    const text = draft.trim()
    if (text && await command('chat:message', { text })) setDraft('')
  }

  return (
    <section className="card">
      <div className={styles.actions}>
        <h2>Game chat</h2>
        {game.status === 'ACTIVE' && (
          <button className="btn ghost" type="button" disabled={disabled}
            onClick={() => void command('chat:toggle', { disabled: !game.chatDisabled })}>
            {game.chatDisabled ? 'Enable chat' : 'Disable chat'}
          </button>
        )}
      </div>
      {!game.chat?.length && <p className={styles.hint}>{game.chatDisabled ? 'Chat is disabled.' : 'No messages yet.'}</p>}
      <ul className={styles.chatList} ref={list} aria-live="polite">
        {game.chat?.map(message => <li key={message._id}><strong>{message.username}</strong> {chatText(message.text)}</li>)}
      </ul>
      {game.status === 'ACTIVE' && !game.chatDisabled && (
        <form className={styles.form} onSubmit={submit}>
          <input aria-label="Chat message" placeholder="Message" maxLength={300} value={draft} disabled={!enabled} onChange={event => setDraft(event.target.value)} />
          <button type="submit" className="btn" disabled={!enabled || !draft.trim()}>Send</button>
        </form>
      )}
    </section>
  )
}

function Report({ opponent, game }) {
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [sending, setSending] = useState(false)
  async function submit(event) {
    event.preventDefault()
    setSending(true)
    try {
      await post('/reports', { reportedId: opponent.id, gameId: game.id, reason: reason.trim() })
      setFeedback({ message: 'Report submitted.', sent: true })
    } catch (error) {
      setFeedback({ message: error.message, sent: false })
    } finally {
      setSending(false)
    }
  }
  return (
    <details>
      <summary>Report player</summary>
      {feedback && <p role={feedback.sent ? 'status' : 'alert'}>{feedback.message}</p>}
      {!feedback?.sent && (
        <form className={styles.form} onSubmit={submit}>
          <textarea rows={3} minLength={3} maxLength={1000} required aria-label="Report reason" value={reason} onChange={event => setReason(event.target.value)} />
          <button className="btn" type="submit" disabled={sending || reason.trim().length < 3}>Submit report</button>
        </form>
      )}
    </details>
  )
}

function Match({ id, spectator }) {
  const navigate = useNavigate()
  const { getSocketCredentials } = useSession()
  const token = spectator ? null : getSocketCredentials().token
  const room = useLiveRoom(id, token, spectator, gameId => navigate(`/game/${gameId}`))
  const game = room.state
  const [orientation, setOrientation] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [submittingMove, setSubmittingMove] = useState(false)

  if (!game) {
    return room.error
      ? <ErrorState title="Room unavailable" message={room.error} onRetry={room.retry} />
      : <LoadingState label="Joining the room…" />
  }
  const flipped = orientation ?? game.colour === 'b'
  const final = finalStatuses.includes(game.status)
  const ready = room.connection === 'connected' && !room.pending
  const opponent = game.colour === 'w' ? game.black : game.white
  const canMove = !spectator && game.status === 'ACTIVE' && game.turn === game.colour && ready
  const opponentClaim = game.opponentDisconnectedAt ? new Date(game.opponentDisconnectedAt).getTime() + 60000 : null
  const resultText = final ? `${statusLabel[game.status]}${game.result && game.result !== '*' ? ` · ${game.result}` : ''}` : statusLabel[game.status]

  async function playMove(uci, promotion) {
    setSubmittingMove(true)
    try { await room.move(uci, promotion) } finally { setSubmittingMove(false) }
  }

  return (
    <div>
      <header className={styles.heading}>
        <div>
          <p><Link to="/">Play</Link> / {spectator ? 'Spectating' : 'Game room'}</p>
          <h1>{game.timeControl?.label ?? 'Chess'} {game.rated ? 'rated' : 'casual'} game</h1>
        </div>
        <div className={styles.actions}>
          <Connection connection={room.connection} />
          {spectator && <span className={styles.hint}>{game.viewers ?? 0} watching</span>}
          <button className="btn ghost" type="button" onClick={() => setOrientation(!flipped)}>Flip board</button>
        </div>
      </header>
      <div className={styles.layout}>
        <BoardTable game={game} canMove={canMove} pending={submittingMove} move={playMove} flipped={flipped} />
        <aside className={styles.sidebar}>
          <section className="card">
            <h2>{resultText}</h2>
            {room.error && <p className={styles.notice} role="alert">{room.error}</p>}
            {room.connection === 'offline' && <button className="btn" type="button" onClick={room.retry}>Reconnect</button>}
            {game.status === 'WAITING' && <p className={styles.hint}>The board opens when both players join.</p>}
            {game.status === 'ACTIVE' && (
              <p className={styles.hint}>{game.turn === 'w' ? 'White' : 'Black'} to move{canMove ? ' · Your turn' : ''}</p>
            )}
            {!final && game.moveNo === 0 && game.deadlineAt && (
              <Countdown date={game.deadlineAt} game={game}>{seconds => <p className={styles.hint}>Opening window: {seconds}s</p>}</Countdown>
            )}
            {!spectator && game.opponentConnected === false && !final && (
              <div className={styles.notice}>
                <p className={styles.hint}>Opponent disconnected.</p>
                {opponentClaim && <Countdown date={opponentClaim} game={game}>{seconds => (
                  <button className="btn" type="button" disabled={!ready || seconds > 0} onClick={() => void room.command('game:claim-win')}>
                    {seconds > 0 ? `Claim win in ${seconds}s` : 'Claim win'}
                  </button>
                )}</Countdown>}
              </div>
            )}
            {!spectator && !final && (
              <>
                <div className={styles.actions}>
                  {game.moveNo < 2 && <button className="btn" type="button" disabled={!ready} onClick={() => setConfirm('abort')}>Abort</button>}
                  {game.status === 'ACTIVE' && <button className="btn danger" type="button" disabled={!ready} onClick={() => setConfirm('resign')}>Resign</button>}
                  {game.status === 'ACTIVE' && !game.drawOffer && (
                    <button className="btn" type="button" disabled={!ready} onClick={() => void room.command('game:draw-offer')}>Offer draw</button>
                  )}
                </div>
                {confirm && (
                  <div className={styles.notice} role="group" aria-label="Confirm game action">
                    <p>Confirm {confirm === 'abort' ? 'abort' : 'resignation'}?</p>
                    <div className={styles.actions}>
                      <button className="btn danger" type="button" disabled={!ready} onClick={() => {
                        void room.command(`game:${confirm}`)
                        setConfirm(null)
                      }}>Confirm</button>
                      <button className="btn" type="button" onClick={() => setConfirm(null)}>Cancel</button>
                    </div>
                  </div>
                )}
                {game.drawOffer && (game.drawOffer === game.colour
                  ? <p className={styles.hint} role="status">Draw offered.</p>
                  : <div className={styles.notice} role="status">
                    <p>Opponent offers a draw.</p>
                    <div className={styles.actions}>
                      <button className="btn" type="button" disabled={!ready} onClick={() => void room.command('game:draw-accept')}>Accept draw</button>
                      <button className="btn ghost" type="button" disabled={!ready} onClick={() => void room.command('game:draw-decline')}>Decline</button>
                    </div>
                  </div>)}
              </>
            )}
            {!spectator && final && <GameResult game={game} pending={room.pending} connection={room.connection} error={room.error}
              retry={() => room.command('game:rematch')} />}
          </section>
          <section className="card">
            <h2>Moves</h2>
            <MoveSheet moves={game.moves} />
          </section>
          {!spectator && <Chat game={game} command={room.command} disabled={!ready} />}
          {!spectator && opponent && <Report opponent={opponent} game={game} />}
        </aside>
      </div>
    </div>
  )
}

export default function LiveRoom({ spectator = false }) {
  const { id } = useParams()
  return <Match key={id} id={id} spectator={spectator} />
}
