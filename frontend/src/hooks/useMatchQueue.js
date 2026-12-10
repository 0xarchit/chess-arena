import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { createSocket, send } from '../api/realtime.js'

export default function useMatchQueue() {
  const navigate = useNavigate()
  const { accessToken: token } = useSession()
  const [searching, setSearching] = useState(null)
  const [since, setSince] = useState(null)
  const [otherPlayers, setOtherPlayers] = useState(null)
  const [error, setError] = useState('')
  const [suggestion, setSuggestion] = useState(false)
  const [ready, setReady] = useState(false)
  const [socialUpdate, setSocialUpdate] = useState(null)
  const socketRef = useRef(null)
  const selection = useRef(null)

  useEffect(() => {
    setReady(false)
    setSearching(null)
    setSince(null)
    setSuggestion(false)
    if (!token) return
    const socket = createSocket(token)
    socketRef.current = socket
    if (!socket) return
    const fail = (error) => {
      setSearching(null)
      setSince(null)
      selection.current = null
      setError(error.message)
    }
    const matched = (value) => {
      const timeControl = selection.current
      selection.current = null
      setSearching(null)
      setSince(null)
      navigate(`/game/${value.gameId}`, {
        state: value.opponent ? { arenaIntro: { opponent: value.opponent, colour: value.colour, timeControl, receivedAt: Date.now() } } : null,
      })
    }
    socket.on('connect', () => {
      setReady(true)
      setError('')
      setSocialUpdate({ scope: 'all' })
    })
    socket.on('disconnect', () => {
      setReady(false)
      if (selection.current) fail(new Error('Queue connection lost. Search again after reconnecting.'))
    })
    socket.on('connect_error', fail)
    socket.on('queue:state', ({ queued, since: queuedSince, timeControl, otherPlayers: count }) => {
      if (queued && selection.current === timeControl && Number.isFinite(queuedSince)) {
        setSince(queuedSince)
        setOtherPlayers(Number.isInteger(count) ? count : null)
      } else if (!queued) {
        selection.current = null
        setSearching(null)
        setSince(null)
        setSuggestion(false)
      }
    })
    socket.on('match:found', matched)
    socket.on('challenge:accepted', matched)
    const updateChallenges = () => setSocialUpdate({ scope: 'challenges' })
    socket.on('challenge:received', updateChallenges)
    socket.on('challenge:closed', updateChallenges)
    socket.on('friends:changed', change => setSocialUpdate({ scope: 'friends', ...change }))
    socket.on('queue:suggestion', value => setSuggestion(value.kind === 'PLAY_AI'))
    socket.connect()
    return () => {
      socketRef.current = null
      selection.current = null
      socket.disconnect()
    }
  }, [navigate, token])

  const start = useCallback(async (timeControl) => {
    if (selection.current) return
    const socket = socketRef.current
    if (!socket?.connected) {
      setError(socket ? 'Matchmaking is disconnected. Reconnect to start your search.' : 'Connect to the arena server to find a human opponent.')
      return
    }
    selection.current = timeControl
    setSearching(timeControl)
    setSince(null)
    setOtherPlayers(null)
    setError('')
    setSuggestion(false)
    try {
      await send(socket, 'queue:join', { timeControl, rated: true })
    } catch (err) {
      if (socketRef.current !== socket || selection.current !== timeControl) return
      selection.current = null
      setError(err.message)
      setSearching(null)
      setSince(null)
    }
  }, [])

  const cancel = useCallback(async () => {
    const socket = socketRef.current
    try {
      const result = await send(socket, 'queue:leave', {})
      if (socketRef.current !== socket) return false
      selection.current = null
      setSearching(null)
      setSince(null)
      setSuggestion(false)
      return result.left !== false
    } catch (err) {
      if (socketRef.current === socket) setError(err.message)
      return false
    }
  }, [])

  return { searching, since, otherPlayers, suggestion, ready, error, start, cancel, socialUpdate, retry: () => socketRef.current?.connect() }
}
