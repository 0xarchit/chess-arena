import { useCallback, useEffect, useState } from 'react'

const idle = { data: null, error: null, loading: true }

export default function useTask3Resource(load, enabled = true) {
  const [result, setResult] = useState(null)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((value) => value + 1), [])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()

    async function run() {
      try {
        const data = await load({ signal: controller.signal })
        if (!controller.signal.aborted) setResult({ load, revision, data, error: null })
      } catch (error) {
        if (!controller.signal.aborted) setResult({ load, revision, data: null, error: error.message })
      }
    }

    void run()
    return () => controller.abort()
  }, [enabled, load, revision])

  const current = enabled && result?.load === load && result.revision === revision
  return current ? { data: result.data, error: result.error, loading: false, refresh } : { ...idle, refresh }
}
