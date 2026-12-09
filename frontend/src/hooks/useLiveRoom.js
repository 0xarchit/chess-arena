import { useEffect, useRef, useState } from 'react'
import { createSocket, send } from '../api/realtime.js'

const finished = new Set(['FINISHED', 'ABORTED', 'VOIDED'])
const empty = { state: null, connection: 'connecting', error: '', pending: false }

function comparePosition(next, current) {
  return (next.positionRevision ?? 0) - (current.positionRevision ?? 0) || next.moveNo - current.moveNo
}

export default function useLiveRoom(gameId, token, spectator = false, onRematch) {
  const relay = useRef(onRematch)
  relay.current = onRematch
  const [room, setRoom] = useState(empty)
  const socketRef = useRef(null)
  const stateRef = useRef(null)
  const savedContext = useRef(null)
  const busy = useRef(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    let joining = false
    let joinEpoch = 0
    const previous = savedContext.current
    const sameContext = previous?.gameId === gameId && previous.token === token && previous.spectator === spectator
    if (!sameContext) stateRef.current = null
    savedContext.current = { gameId, token, spectator }
    setRoom({ ...empty, state: stateRef.current })
    const socket = createSocket(spectator ? undefined : token)
    socketRef.current = socket
    const update = (patch) => {
      if (alive) setRoom(current => ({ ...current, ...patch }))
    }
    const receive = (next) => {
      stateRef.current = next
      update({ state: next })
    }
    if (!socket) {
      update({ connection: 'offline', error: 'Connect to the Chess Arena server to open a live room.' })
      return
    }
    const isGame = data => (data.gameId ?? data.id) === gameId
    const join = async () => {
      if (joining) return
      joining = true
      const epoch = ++joinEpoch
      update({ connection: 'syncing', error: '' })
      try {
        await send(socket, spectator ? 'watch:join' : 'game:join', { gameId })
        if (epoch === joinEpoch && socket.connected && stateRef.current) update({ connection: 'connected' })
      } catch (err) {
        if (epoch === joinEpoch) update({ error: err.message, connection: 'offline' })
      } finally {
        if (epoch === joinEpoch) {
          joining = false
          if (!socket.connected) update({ connection: 'offline' })
        }
      }
    }

    socket.on('connect', join)
    socket.on('disconnect', () => {
      joinEpoch++
      joining = false
      update({ connection: 'offline' })
    })
    socket.on('connect_error', error => update({ connection: 'offline', error: error.message }))
    socket.io.on('reconnect_attempt', () => update({ connection: 'connecting' }))

    socket.on('game:state', value => {
      if (!isGame(value)) return
      const latest = stateRef.current
      if (latest && (comparePosition(value, latest) < 0 ||
        (finished.has(latest.status) && !finished.has(value.status)))) return
      const positionChanged = latest?.fen !== value.fen || latest?.positionRevision !== value.positionRevision
      const snapshotVersion = (latest?.snapshotVersion ?? 0) + Number(positionChanged)
      receive({ ...latest, ...value, snapshotVersion, drawOffer: value.drawOffer ?? null, receivedAt: Date.now() })
      update({ connection: 'connected', error: '' })
    })

    socket.on('game:moved', value => {
      const latest = stateRef.current
      if (!isGame(value)) return
      if (latest && (finished.has(latest.status) || comparePosition(value, latest) <= 0)) return
      if (!latest || (value.positionRevision ?? 0) !== (latest.positionRevision ?? 0) ||
        value.moveNo !== latest.moveNo + 1) {
        void join()
        return
      }
      receive({
        ...latest,
        ...value,
        moves: [...latest.moves, { san: value.san, uci: value.uci, fen: value.fen, by: value.by, at: value.at }],
        receivedAt: Date.now(),
      })
      update({ takebackNotice: '' })
    })

    socket.on('game:over', value => {
      if (!isGame(value) || !stateRef.current) return
      receive({ ...stateRef.current, ...value, clockRunning: false, receivedAt: Date.now() })
    })

    function patchGame(value, patch) {
      if (isGame(value) && stateRef.current) receive({ ...stateRef.current, ...patch })
    }
    socket.on('watch:viewers', value => patchGame(value, { viewers: value.viewers }))
    socket.on('opponent:status', value => patchGame(value, {
      opponentConnected: value.connected,
      opponentDisconnectedAt: value.since,
    }))
    socket.on('game:draw-offer', value => patchGame(value, { drawOffer: value.colour }))
    socket.on('game:draw-decline', value => patchGame(value, { drawOffer: null }))
    socket.on('game:takeback-request', value => {
      if (!isGame(value)) return
      patchGame(value, { takebackOffer: value.offer })
      update({ takebackNotice: '' })
    })
    for (const [decision, message] of [['accept', 'Takeback accepted.'], ['decline', 'Takeback declined.']]) {
      socket.on(`game:takeback-${decision}`, value => {
        if (!isGame(value) || !stateRef.current) return
        if (stateRef.current.takebackOffer?.id === value.offer?.id) patchGame(value, { takebackOffer: null })
        update({ takebackNotice: message })
      })
    }
    socket.on('game:rematch', value => patchGame(value, { requestedBy: value.requestedBy }))
    socket.on('chat:toggle', value => patchGame(value, { chatDisabled: value.disabled }))
    socket.on('chat:mute', value => patchGame(value, { chatMuted: value.muted, chat: value.muted ? [] : value.chat }))
    socket.on('chat:message', value => {
      if (stateRef.current?.chatMuted) return
      const chat = stateRef.current?.chat ?? []
      if (!chat.some(message => message._id === value._id)) patchGame(value, { chat: [...chat, value] })
    })
    socket.on('match:found', value => {
      if (value.rematchOf === gameId) relay.current?.(value.gameId)
    })
    socket.connect()

    return () => {
      alive = false
      busy.current = false
      socketRef.current = null
      socket.disconnect()
    }
  }, [attempt, gameId, spectator, token])

  async function command(event, payload = {}) {
    if (busy.current) return false
    busy.current = true
    setRoom(current => ({ ...current, pending: true, error: '' }))
    const socket = socketRef.current
    try {
      const result = await send(socket, event, { gameId, ...payload })
      if (socketRef.current !== socket) return false
      if (result?.gameId && event === 'game:rematch') relay.current?.(result.gameId)
      if (event === 'chat:mute' && stateRef.current && stateRef.current.chatMuted !== result.muted) {
        const state = { ...stateRef.current, chatMuted: result.muted, chat: result.muted ? [] : result.chat }
        stateRef.current = state
        setRoom(current => ({ ...current, state }))
      }
      return true
    } catch (err) {
      if (socketRef.current === socket) setRoom(current => ({ ...current, error: err.message }))
      if (socket?.connected && (['STALE_MOVE', 'SOCKET_TIMEOUT'].includes(err.code) ||
        (err.code === 'CONFLICT' && event.startsWith('game:takeback-')))) {
        void send(socket, spectator ? 'watch:join' : 'game:join', { gameId }).catch(() => {})
      }
      return false
    } finally {
      if (socketRef.current === socket) {
        busy.current = false
        setRoom(current => ({ ...current, pending: false }))
      }
    }
  }

  return {
    ...room, command,
    move: (uci, promotion) => command('game:move', {
      uci, promotion,
      moveNo: (stateRef.current?.moveNo ?? 0) + 1,
      positionRevision: stateRef.current?.positionRevision ?? 0,
    }),
    retry: () => setAttempt(current => current + 1),
  }
}
