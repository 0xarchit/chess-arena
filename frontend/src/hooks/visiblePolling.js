export function pollWhileVisible(run, delay) {
  let controller
  let timer
  let stopped = false
  let nextAllowedAt = 0

  async function refresh() {
    if (stopped || document.hidden || controller) return
    const remaining = nextAllowedAt - Date.now()
    if (remaining > 0) {
      timer = window.setTimeout(refresh, remaining)
      return
    }
    const attempt = new AbortController()
    controller = attempt
    try {
      const keepPolling = await run(attempt.signal)
      if (stopped || attempt.signal.aborted) return
      if (keepPolling === false) stop()
      else if (keepPolling) {
        const interval = typeof keepPolling === 'number' ? Math.max(delay, keepPolling) : delay
        if (typeof keepPolling === 'number') nextAllowedAt = Date.now() + interval
        if (!document.hidden) timer = window.setTimeout(refresh, interval)
      }
    } finally {
      if (controller === attempt) controller = undefined
    }
  }

  function visibilityChanged() {
    window.clearTimeout(timer)
    if (document.hidden) {
      controller?.abort()
      controller = undefined
    } else void refresh()
  }

  function stop() {
    stopped = true
    window.clearTimeout(timer)
    controller?.abort()
    document.removeEventListener('visibilitychange', visibilityChanged)
  }

  document.addEventListener('visibilitychange', visibilityChanged)
  void refresh()
  return stop
}
