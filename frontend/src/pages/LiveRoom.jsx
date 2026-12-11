import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { get, post } from '../api/client.js'
import ArenaMatchIntro from '../components/ArenaMatchIntro.jsx'
import ChessPiece from '../components/ChessPiece.jsx'
import { BoardTable, Connection, Countdown } from '../components/LiveMatch.jsx'
import { MoveHistory, PlaybackBar } from '../components/MatchPlayback.jsx'
import { BoardTools, GameLinks, useBoardSettings } from '../components/MatchTools.jsx'
import { playbackPosition } from '../components/matchPlayback.js'
import { ErrorState, LoadingState } from '../components/States.jsx'
import useLiveRoom from '../hooks/useLiveRoom.js'
import { playChessSound } from '../hooks/chessSounds.js'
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
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

function GameResult({ game, retry, pending, connection, error }) {
  const dialog = useRef(null)
  const [dismissed, setDismissed] = useState(false)
  const [finalSummary, setFinalSummary] = useState(null)
  const prior = game.ratingBefore?.[game.colour]
  useEffect(() => {
    if (!dismissed && !dialog.current.open) dialog.current.showModal()
  }, [dismissed])
  useEffect(() => {
    if (!game.rated || game.status !== 'FINISHED' || Number.isFinite(prior)) return
    const request = new AbortController()
    get(`/games/${encodeURIComponent(game.id)}`, { auth: false, signal: request.signal })
      .then(result => { if (!request.signal.aborted) setFinalSummary(result) })
      .catch(() => {})
    return () => request.abort()
  }, [game.id, game.rated, game.status, prior])
  const canRematch = game.status !== 'VOIDED' && connection === 'connected'
  const ownId = (game.colour === 'w' ? game.white : game.black).id
  const sent = game.requestedBy?.includes(ownId)
  const delta = game.rated && game.status === 'FINISHED'
    ? game.ratingDelta?.[game.colour] ?? finalSummary?.ratingDelta?.[game.colour] : null
  const before = prior ?? finalSummary?.ratingBefore?.[game.colour]
  const who = game.result === '1-0' ? 'w' : game.result === '0-1' ? 'b' : null
  const opponent = game.colour === 'w' ? game.black : game.white
  const won = who === game.colour
  const title = game.status === 'VOIDED' ? 'Game voided'
    : game.status === 'ABORTED' ? 'Game aborted'
      : who ? won ? 'Victory' : 'Defeat' : 'Draw'
  return (
    <>
      {dismissed && <button className="btn" type="button" onClick={() => setDismissed(false)}>Show result</button>}
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="live-result-title"
        data-victory={won} onClose={() => setDismissed(true)}>
        <div className={styles.resultMark}><ChessPiece type={won ? 'k' : 'n'} color={game.colour} /></div>
        <h2 id="live-result-title">{title}</h2>
        <p className={styles.resultLine}>{reasons[game.reason] ?? game.status}</p>
        <p className={styles.resultOpponent}>
          {game.result && game.result !== '*' && <strong>{game.result}</strong>}
          <span>vs {opponent.username}</span>
          <span>{game.rated && game.status === 'FINISHED' ? 'Rated' : 'Unrated'}</span>
        </p>
        {delta != null && <dl className={styles.ratingResult}>
          {Number.isFinite(before) && (
            <><div><dt>Previous</dt><dd>{before}</dd></div><div><dt>New rating</dt><dd>{before + delta}</dd></div></>
          )}
          <div data-direction={delta > 0 ? 'up' : delta < 0 ? 'down' : 'even'}>
            <dt>Rating change</dt><dd>{delta >= 0 ? '+' : ''}{delta}</dd>
          </div>
        </dl>}
        {error && <p className={styles.notice} role="alert">{error}</p>}
        <div className={styles.actions}>
          {game.status === 'FINISHED' && <Link className="btn primary" to={`/review/${game.id}`}>Review game</Link>}
          {canRematch && (
            <button className="btn" type="button" disabled={pending || sent} onClick={() => void retry()}>
              {sent ? 'Rematch requested' : game.requestedBy?.length ? 'Accept rematch' : 'Rematch'}
            </button>
          )}
          <Link className="btn ghost" to="/">Return to Arena</Link>
          <button className="btn ghost" type="button" onClick={() => dialog.current.close()}>View final board</button>
        </div>
      </dialog>
    </>
  )
}

function Chat({ game, command, disabled }) {
  const [draft, setDraft] = useState('')
  const canChat = game.status === 'ACTIVE' && !game.chatDisabled && !game.chatMuted
  const list = useRef(null)
  const follow = useRef(true)
  const messageCount = game.chat?.length ?? 0
  useEffect(() => {
    if (list.current && follow.current) list.current.scrollTop = list.current.scrollHeight
  }, [messageCount])
  async function submit(event) {
    event.preventDefault()
    const text = draft.trim()
    if (text && await command('chat:message', { text })) {
      setDraft('')
      if (list.current) list.current.scrollTop = list.current.scrollHeight
      follow.current = true
    }
  }

  return (
    <section className={styles.panel} aria-label="Game chat">
      <header className={styles.panelHeader}>
        <h2>Game chat</h2>
        <div className={styles.actions}>
          <button className={styles.chatToggle} type="button" disabled={disabled}
            onClick={() => void command('chat:mute', { muted: !game.chatMuted })}>
            {game.chatMuted ? 'Unmute chat' : 'Mute chat'}
          </button>
          {game.status === 'ACTIVE' && (
            <button className={styles.chatToggle} type="button" disabled={disabled}
              onClick={() => void command('chat:toggle', { disabled: !game.chatDisabled })}>
              {game.chatDisabled ? 'Enable chat' : 'Disable chat'}
            </button>
          )}
        </div>
      </header>
      {game.chatMuted ? <p className={styles.emptyNote}>Chat is muted for you.</p> : <>
        {!messageCount && <p className={styles.emptyNote}>{game.chatDisabled ? 'Chat is disabled.' : 'No messages yet.'}</p>}
        <ul className={styles.chatList} ref={list} aria-live="polite"
          onScroll={({ currentTarget }) => {
            follow.current = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 28
          }}>
          {game.chat?.map(message => (
            <li key={message._id}>
              <div className={styles.messageMeta}>
                <strong>{message.username}</strong>
                {message.at && <time dateTime={message.at}>{timeFormat.format(new Date(message.at))}</time>}
              </div>
              <p>{chatText(message.text)}</p>
            </li>
          ))}
        </ul>
      </>}
      {canChat && (
        <form className={styles.form} onSubmit={submit}>
          <input aria-label="Chat message" placeholder="Message" maxLength={300} value={draft} disabled={disabled} onChange={event => setDraft(event.target.value)} />
          <button type="submit" className="btn" disabled={disabled || !draft.trim()}>Send</button>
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
    <details className={styles.report}>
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
  const { state: locationState } = useLocation()
  const { accessToken } = useSession()
  const token = spectator ? null : accessToken
  const room = useLiveRoom(id, token, spectator, gameId => navigate(`/game/${gameId}`))
  const game = room.state
  const [orientation, setOrientation] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [settings, setSettings] = useBoardSettings()
  const [historyOpen, setHistoryOpen] = useState(false)
  const soundtrack = useRef(null)

  useEffect(() => {
    if (!game || spectator) return
    const previous = soundtrack.current
    soundtrack.current = game.status
    if ((!previous || previous === 'WAITING') && game.status === 'ACTIVE' && game.moveNo === 0) playChessSound('start')
    if (previous && !finalStatuses.includes(previous) && finalStatuses.includes(game.status)) playChessSound('end')
  }, [game, spectator])

  if (!game) {
    return room.error
      ? <ErrorState title="Room unavailable" message={room.error} onRetry={room.retry} />
      : <LoadingState label="Joining the room…" />
  }
  const flipped = orientation ?? game.colour === 'b'
  const final = finalStatuses.includes(game.status)
  const ready = room.connection === 'connected' && !room.pending
  const position = playbackPosition(game, cursor)
  const opponent = game.colour === 'w' ? game.black : game.white
  const liveTurn = !spectator && game.status === 'ACTIVE' && game.turn === game.colour
  const canMove = liveTurn && ready && !position.viewingHistory
  const canQueue = !spectator && game.colour && game.status === 'ACTIVE' &&
    !liveTurn && ready && !position.viewingHistory
  const canTakeback = game.status === 'ACTIVE' && !game.rated && game.moveNo > 0
  const takebackOffer = game.takebackOffer
  const opponentClaim = game.opponentDisconnectedAt ? new Date(game.opponentDisconnectedAt).getTime() + 60000 : null
  const resultText = final ? `${statusLabel[game.status]}${game.result && game.result !== '*' ? ` · ${game.result}` : ''}` : statusLabel[game.status]

  function selectPosition(ply) {
    const next = Math.max(0, Math.min(ply, position.total))
    if (next < position.total) room.cancelPremove()
    setCursor(next === position.total ? null : next)
  }

  return (
    <div className={styles.room}>
      {!spectator && <ArenaMatchIntro intro={locationState?.arenaIntro} game={game} />}
      <header className={styles.heading}>
        <div>
          <nav className={styles.crumbs} aria-label="Breadcrumb">
            <Link to="/">Lobby</Link><span aria-hidden="true">/</span>
            <span aria-current="page">{spectator ? 'Spectating' : 'Game room'}</span>
          </nav>
          <h1 aria-label={`${game.white.username} versus ${game.black.username}`}>
            <span>{game.white.username}</span>
            <span className={styles.versus}>vs</span>
            <span>{game.black.username}</span>
          </h1>
        </div>
        <div className={styles.matchMeta}>
          <span className={styles.format}>{game.timeControl?.label ?? 'Chess'} · {game.rated ? 'Rated' : 'Casual'}</span>
          <Connection connection={room.connection} />
          {spectator && <span className={styles.audience}>{game.viewers ?? 0} watching</span>}
        </div>
      </header>
      <div className={styles.layout}>
        <div className={styles.boardColumn}>
          <div className={styles.boardSurface}>
            <div className={styles.boardTop}>
              <div className={styles.boardStatus}>
                {liveTurn && ready && (position.viewingHistory ? 'Your turn · Return live' : 'Your turn')}
                {!liveTurn && game.status === 'ACTIVE' && `${game.turn === 'w' ? 'White' : 'Black'} to move`}
                {liveTurn && room.pending && <LoadingState label="Sending action…" inline />}
                {game.status !== 'ACTIVE' && statusLabel[game.status]}
              </div>
              <BoardTools settings={settings} setSettings={setSettings} onFlip={() => setOrientation(!flipped)} />
            </div>
            <BoardTable game={game} position={position} settings={settings} canMove={canMove}
              pending={room.pending} move={room.move} flipped={flipped} animationKey={game.snapshotVersion}
              premove={{
                premoveColour: canQueue ? game.colour : undefined,
                queuedMove: room.queuedMove,
                onPremove: room.queuePremove,
                onCancelPremove: room.cancelPremove,
              }} />
            {room.queuedMove && (
              <div className={styles.boardTop}>
                <span className={styles.boardStatus} role="status">
                  Premove {room.queuedMove.from}–{room.queuedMove.to}
                  {room.queuedMove.promotion && `=${room.queuedMove.promotion.toUpperCase()}`}
                </span>
                <button className="btn ghost" type="button" onClick={room.cancelPremove}>Cancel premove</button>
              </div>
            )}
            <PlaybackBar position={position} ended={final} selectPosition={selectPosition} liveTurn={liveTurn} />
          </div>
        </div>
        <aside className={styles.sidebar}>
          <section className={styles.panel} aria-labelledby="live-status-title">
            <header className={styles.panelHeader}>
              <h2 id="live-status-title">{final ? 'Result' : spectator ? 'Game status' : 'Match controls'}</h2>
              <span>{resultText}</span>
            </header>
            {room.error && <p className={styles.notice} role="alert">{room.error}</p>}
            {room.connection === 'offline' && <button className="btn" type="button" onClick={room.retry}>Reconnect</button>}
            {game.status === 'WAITING' && <p className={styles.hint}>The board opens when both players join.</p>}
            {spectator && !final && <p className={styles.hint}>Watch each move as it happens, or select an earlier move to replay.</p>}
            {final && game.reason && <p className={styles.hint}>{reasons[game.reason] ?? resultText}</p>}
            {!final && !game.clockRunning && game.moveNo === 0 && game.deadlineAt && (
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
                  {game.moveNo + (game.positionRevision ?? 0) < 2 && <button className="btn" type="button" disabled={!ready} onClick={() => setConfirm('abort')}>Abort</button>}
                  {game.status === 'ACTIVE' && <button className="btn danger" type="button" disabled={!ready} onClick={() => setConfirm('resign')}>Resign</button>}
                  {game.status === 'ACTIVE' && !game.drawOffer && (
                    <button className="btn" type="button" disabled={!ready} onClick={() => void room.command('game:draw-offer')}>Offer draw</button>
                  )}
                  {canTakeback && !takebackOffer && (
                    <button className="btn" type="button" disabled={!ready} onClick={() => void room.command('game:takeback-request')}>Request takeback</button>
                  )}
                </div>
                {canTakeback && takebackOffer && (takebackOffer.colour === game.colour
                  ? <p className={styles.hint} role="status">Takeback requested.</p>
                  : <div className={styles.notice}>
                    <p role="status">Opponent requested a takeback.</p>
                    <div className={styles.actions}>
                      <button className="btn" type="button" disabled={!ready}
                        onClick={() => void room.command('game:takeback-accept', { offerId: takebackOffer.id })}>Accept takeback</button>
                      <button className="btn ghost" type="button" disabled={!ready}
                        onClick={() => void room.command('game:takeback-decline', { offerId: takebackOffer.id })}>Decline takeback</button>
                    </div>
                  </div>)}
                {room.takebackNotice && <p className={styles.hint} role="status">{room.takebackNotice}</p>}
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
          <button className={styles.historyToggle} type="button" aria-expanded={historyOpen} aria-controls="match-move-history"
            onClick={() => setHistoryOpen(open => !open)}>
            {historyOpen ? 'Hide move history' : 'Show move history'} <span>{game.moveNo ?? 0} plies</span>
          </button>
          <div id="match-move-history" className={styles.historyDrawer} data-open={historyOpen}>
            <MoveHistory moves={game.moves} position={position} selectPosition={selectPosition} />
          </div>
          {!spectator && <Chat game={game} command={room.command} disabled={!ready} />}
          <GameLinks id={id} final={final} status={game.status} canReview={game.status === 'FINISHED'} spectator={spectator}
            visibility={game.visibility} onVisibility={room.updateVisibility} />
          {!spectator && opponent && <Report opponent={opponent} game={game} />}
        </aside>
      </div>
    </div>
  )
}

export default function LiveRoom({ spectator = false }) {
  const { id } = useParams()
  const { user } = useSession()
  const gameId = id.toLowerCase()
  return <Match key={`${gameId}:${spectator ? 'spectator' : user?.id ?? ''}`} id={gameId} spectator={spectator} />
}
