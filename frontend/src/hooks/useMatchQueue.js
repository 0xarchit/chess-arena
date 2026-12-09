import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { createSocket, send } from '../api/realtime.js'

export default function useMatchQueue() {
  const navigate = useNavigate()
  const { accessToken: token } = useSession()
  const [searching, setSearching] = useState(null)
  const [since, setSince] = useState(null)
  const [error, setError] = useState('')
  const [suggestion, setSuggestion] = useState(false)
  const [ready, setReady] = useState(false)
  const [challengeRevision, setChallengeRevision] = useState(0)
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
    })
    socket.on('disconnect', () => {
      setReady(false)
      if (selection.current) fail(new Error('Queue connection lost. Search again after reconnecting.'))
    })
    socket.on('connect_error', fail)
    socket.on('queue:state', ({ queued, since: queuedSince, timeControl }) => {
      if (queued && selection.current === timeControl && Number.isFinite(queuedSince)) {
        setSince(queuedSince)
      } else if (!queued) {
        selection.current = null
        setSearching(null)
        setSince(null)
        setSuggestion(false)
      }
    })
    socket.on('match:found', matched)
    socket.on('challenge:accepted', matched)
    const updateChallenges = () => setChallengeRevision(value => value + 1)
    socket.on('challenge:received', updateChallenges)
    socket.on('challenge:closed', updateChallenges)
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
    selection.current = timeControl
    setSearching(timeControl)
    setSince(Date.now())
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
    try {
      await send(socketRef.current, 'queue:leave', {})
      selection.current = null
      setSearching(null)
      setSince(null)
      setSuggestion(false)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  return { searching, since, suggestion, ready, error, start, cancel, challengeRevision, retry: () => socketRef.current?.connect() }
}
