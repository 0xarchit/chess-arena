import { useCallback, useEffect, useState } from 'react'
import { pollWhileVisible } from './visiblePolling.js'

const idle = { data: null, error: null, loading: true, refreshing: false }

export default function useTask3Resource(load, enabled = true, pollInterval) {
  const [result, setResult] = useState(null)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((value) => value + 1), [])

  useEffect(() => {
    if (!enabled) return
    async function run(signal) {
      if (pollInterval) {
        setResult(previous => previous?.load === load && previous.data != null
          ? { ...previous, revision, refreshing: true } : previous)
      }
      try {
        const data = await load({ signal })
        if (!signal.aborted) setResult({ load, revision, data, error: null })
      } catch (error) {
        if (signal.aborted) return false
        if (pollInterval && error.retryAfterMs) {
          setResult(previous => previous?.load === load && previous.refreshing
            ? { ...previous, refreshing: false } : previous)
          return error.retryAfterMs
        }
        setResult({ load, revision, data: null, error: error.message })
      }
      return true
    }

    if (pollInterval) return pollWhileVisible(run, pollInterval)
    const controller = new AbortController()
    void run(controller.signal)
    return () => controller.abort()
  }, [enabled, load, revision, pollInterval])

  const current = enabled && result?.load === load && result.revision === revision
  if (current) return { data: result.data, error: result.error, loading: false, refreshing: result.refreshing ?? false, refresh }
  if (enabled && result?.load === load && result.data != null) {
    return { data: result.data, error: null, loading: false, refreshing: true, refresh }
  }
  return { ...idle, refresh }
}
