import { useEffect, useRef, useState } from 'react'
import { createSocket, send } from '../api/realtime.js'
import { readyPremove } from '../components/premove.js'

const finished = new Set(['FINISHED', 'ABORTED', 'VOIDED'])
const empty = { state: null, connection: 'connecting', error: '', pending: false }

function comparePosition(next, current) {
  return (next.positionRevision ?? 0) - (current.positionRevision ?? 0) || next.moveNo - current.moveNo
}

export function latestVisibility(current, next) {
  return (next?.revision ?? 0) < (current?.revision ?? 0) ? current : next
}

export default function useLiveRoom(gameId, token, spectator = false, onRematch) {
  const relay = useRef(onRematch)
  relay.current = onRematch
  const [room, setRoom] = useState(empty)
  const socketRef = useRef(null)
  const stateRef = useRef(null)
  const savedContext = useRef(null)
  const busy = useRef(false)
  const premove = useRef(null)
  const [queuedMove, setQueuedMove] = useState(null)
  const [attempt, setAttempt] = useState(0)

  function cancelPremove() {
    premove.current = null
    setQueuedMove(null)
  }

  function queuePremove({ from, to, promotion }) {
    const game = stateRef.current
    if (spectator || !socketRef.current?.connected || busy.current ||
      game?.status !== 'ACTIVE' || !game.colour || game.turn === game.colour) return
    const next = { from, to, promotion, moveNo: game.moveNo, positionRevision: game.positionRevision ?? 0 }
    premove.current = next
    setQueuedMove(next)
  }

  function flushPremove() {
    const queued = premove.current
    if (!queued?.ready || busy.current) return
    const game = stateRef.current
    cancelPremove()
    if (game?.status === 'ACTIVE' && game.clockRunning && game.turn === game.colour &&
      game.moveNo === queued.moveNo + 1 && (game.positionRevision ?? 0) === queued.positionRevision &&
      socketRef.current?.connected) {
      void command('game:move', {
        uci: queued.ready.lan, promotion: queued.ready.promotion,
        moveNo: game.moveNo + 1, positionRevision: queued.positionRevision,
      })
    }
  }

  useEffect(() => {
    let alive = true
    let joining = false
    let joinEpoch = 0
    const previous = savedContext.current
    const sameContext = previous?.gameId === gameId && previous.token === token && previous.spectator === spectator
    if (!sameContext) stateRef.current = null
    savedContext.current = { gameId, token, spectator }
    setRoom({ ...empty, state: stateRef.current })
    cancelPremove()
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
      cancelPremove()
      joining = true
      const epoch = ++joinEpoch
      update({ connection: 'syncing', error: '' })
      try {
        await send(socket, spectator ? 'watch:join' : 'game:join', { gameId })
        if (epoch === joinEpoch && socket.connected && stateRef.current) update({ connection: 'connected' })
      } catch (err) {
        if (epoch === joinEpoch) {
          if (spectator && err.code === 'NOT_FOUND') receive(null)
          update({ error: err.message, connection: 'offline' })
        }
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
      cancelPremove()
      update({ connection: 'offline' })
    })
    socket.on('connect_error', error => update({ connection: 'offline', error: error.message }))
    socket.io.on('reconnect_attempt', () => update({ connection: 'connecting' }))

    socket.on('game:state', value => {
      if (!isGame(value)) return
      const latest = stateRef.current
      if (latest && (comparePosition(value, latest) < 0 ||
        (finished.has(latest.status) && !finished.has(value.status)))) return
      cancelPremove()
      const positionChanged = latest?.fen !== value.fen || latest?.positionRevision !== value.positionRevision
      const snapshotVersion = (latest?.snapshotVersion ?? 0) + Number(positionChanged)
      receive({ ...latest, ...value, visibility: latestVisibility(latest?.visibility, value.visibility),
        snapshotVersion, drawOffer: value.drawOffer ?? null, receivedAt: Date.now() })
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
      const next = {
        ...latest,
        ...value,
        moves: [...latest.moves, { san: value.san, uci: value.uci, fen: value.fen, by: value.by, at: value.at }],
        receivedAt: Date.now(),
      }
      receive(next)
      const queued = premove.current
      if (queued) {
        const ready = readyPremove(queued, latest, next)
        if (ready) {
          premove.current = { ...queued, ready }
          flushPremove()
        } else cancelPremove()
      }
      update({ takebackNotice: '' })
    })

    socket.on('game:over', value => {
      if (!isGame(value) || !stateRef.current) return
      cancelPremove()
      receive({ ...stateRef.current, ...value, clockRunning: false, receivedAt: Date.now() })
    })

    function patchGame(value, patch) {
      if (isGame(value) && stateRef.current) receive({ ...stateRef.current, ...patch })
    }
    socket.on('game:visibility', ({ gameId: changedId, ...visibility }) => {
      if (changedId === gameId && stateRef.current) updateVisibility(visibility)
    })
    socket.on('watch:revoked', value => {
      if (!spectator || !isGame(value)) return
      joinEpoch++
      joining = false
      receive(null)
      update({ connection: 'offline', error: 'This game is now private.' })
    })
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

  function updateVisibility(visibility) {
    const game = stateRef.current
    if (!game || latestVisibility(game.visibility, visibility) !== visibility) return
    const state = { ...game, visibility }
    stateRef.current = state
    setRoom(current => ({ ...current, state }))
  }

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
        cancelPremove()
        void send(socket, spectator ? 'watch:join' : 'game:join', { gameId }).catch(() => {})
      }
      return false
    } finally {
      if (socketRef.current === socket) {
        busy.current = false
        setRoom(current => ({ ...current, pending: false }))
        flushPremove()
      }
    }
  }

  return {
    ...room, command, queuedMove, queuePremove, cancelPremove, updateVisibility,
    move: (uci, promotion) => command('game:move', {
      uci, promotion,
      moveNo: (stateRef.current?.moveNo ?? 0) + 1,
      positionRevision: stateRef.current?.positionRevision ?? 0,
    }),
    retry: () => setAttempt(current => current + 1),
  }
}
