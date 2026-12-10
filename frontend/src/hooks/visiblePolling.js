export function pollWhileVisible(run, delay) {
  let controller
  let timer
  let stopped = false

  async function refresh() {
    if (stopped || document.hidden || controller) return
    const attempt = new AbortController()
    controller = attempt
    try {
      const keepPolling = await run(attempt.signal)
      if (stopped || attempt.signal.aborted) return
      if (keepPolling === false) stop()
      else if (!document.hidden && keepPolling) {
        timer = window.setTimeout(refresh, delay)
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
