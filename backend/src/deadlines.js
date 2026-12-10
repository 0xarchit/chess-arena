export function createDeadlineScheduler({ load, expire, observe = () => {}, failure = () => {} }) {
  const deadlines = new Map();
  let timer;
  let pending;
  let stopped = false;
  let initialising = false;

  function arm(retryDelay) {
    clearTimeout(timer);
    if (stopped || initialising || pending || !deadlines.size) return;
    let nearest = Infinity;
    for (const at of deadlines.values()) nearest = Math.min(nearest, at);
    const delay = retryDelay ?? Math.max(0, nearest - Date.now());
    timer = setTimeout(() => void run().catch(error => {
      failure('deadline');
      console.error('Deadline processing failed:', error.name);
      arm(1000);
    }), Math.min(delay, 2 ** 31 - 1));
    timer.unref();
  }

  function track(game) {
    if (stopped) return;
    const at = ['WAITING', 'ACTIVE'].includes(game.status) && game.deadlineAt ? +game.deadlineAt : null;
    const id = String(game._id);
    if (at === null) {
      if (deadlines.delete(id)) arm();
    } else if (deadlines.get(id) !== at) {
      deadlines.set(id, at);
      arm();
    }
  }

  function run() {
    if (pending) return pending;
    clearTimeout(timer);
    pending = (async () => {
      const now = Date.now();
      const due = [...deadlines].filter(([, at]) => at <= now).sort((a, b) => a[1] - b[1]);
      for (let index = 0; index < due.length && !stopped; index += 8) {
        const results = await Promise.allSettled(due.slice(index, index + 8).map(async ([id, at]) => {
          if (deadlines.get(id) !== at) return;
          try {
            const game = await expire(id);
            if (game?.endReason === 'TIMEOUT' || game?.endReason === 'ABORT') {
              observe('timeout_delay', Math.max(0, Date.now() - at));
            }
          } catch (error) {
            if (error.status !== 404) throw error;
            if (deadlines.get(id) === at) deadlines.delete(id);
          }
        }));
        const failure = results.find(result => result.status === 'rejected');
        if (failure) throw failure.reason;
      }
    })().then(() => {
      pending = undefined;
      arm();
    }, error => {
      pending = undefined;
      throw error;
    });
    return pending;
  }

  async function initialise() {
    initialising = true;
    try {
      for (const game of await load()) track(game);
      await run();
    } finally {
      initialising = false;
      arm();
    }
  }

  async function close() {
    stopped = true;
    clearTimeout(timer);
    await pending?.catch(() => {});
  }

  return { initialise, track, close };
}
