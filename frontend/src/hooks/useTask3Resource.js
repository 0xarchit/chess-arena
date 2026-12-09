import { useCallback, useEffect, useState } from 'react'

const idle = { data: null, error: null, loading: true }

export default function useTask3Resource(load, enabled = true) {
  const [state, setState] = useState(idle)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((value) => value + 1), [])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    setState(idle)

    async function run() {
      try {
        const data = await load({ signal: controller.signal })
        if (!controller.signal.aborted) setState({ data, error: null, loading: false })
      } catch (error) {
        if (!controller.signal.aborted) setState({ data: null, error: error.message, loading: false })
      }
    }

    void run()
    return () => controller.abort()
  }, [enabled, load, revision])

  return { ...state, refresh }
}
