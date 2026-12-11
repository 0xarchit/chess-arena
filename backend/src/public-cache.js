import { randomUUID } from 'node:crypto';
import { createValkeyConnection, traceValkey } from './valkey.js';

export function createPublicCache(url, telemetry) {
  const namespace = `arena:public:${randomUUID()}`;
  const revisions = { live: 0, leaderboard: 0 };
  const pending = new Map();
  let liveVisibilityRevision = 0;
  const connection = createValkeyConnection(url);

  function read(list, variant, seconds, load) {
    const key = `${namespace}:${list}:${revisions[list]}:${variant}`;
    if (pending.has(key)) return pending.get(key);
    const operation = (async () => {
      const cache = connection.readyClient();
      let status = connection.configured ? 'UNAVAILABLE' : 'BYPASS';
      if (cache) {
        try {
          const value = await traceValkey('GET', () => cache.get(key));
          if (value !== null) {
            const data = JSON.parse(value);
            telemetry.count('cache_hits');
            return { data, status: 'HIT' };
          }
          status = 'MISS';
          telemetry.count('cache_misses');
        } catch {
          connection.backoff();
          telemetry.count('cache_unavailable');
        }
      } else if (connection.configured) telemetry.count('cache_unavailable');
      const data = await load();
      const writer = connection.readyClient();
      if (writer) {
        // An older key can expire on its own after a concurrent invalidation.
        const value = JSON.stringify(data);
        void traceValkey('SET', () => writer.set(key, value, { expiration: { type: 'EX', value: seconds } }))
          .catch(() => { connection.backoff(); telemetry.count('cache_unavailable'); });
      }
      return { data, status };
    })().finally(() => pending.delete(key));
    pending.set(key, operation);
    return operation;
  }

  return {
    read,
    invalidate(list) { revisions[list]++; },
    get liveVisibilityRevision() { return liveVisibilityRevision; },
    invalidateLiveVisibility() {
      liveVisibilityRevision++;
      revisions.live++;
    },
    close: connection.close,
  };
}
