import { randomUUID } from 'node:crypto';
import { createClient } from '@redis/client';
import { SpanKind, SpanStatusCode, trace } from '@opentelemetry/api';

const cacheTracer = trace.getTracer('chess-arena.valkey');

function traceCommand(name, run) {
  return cacheTracer.startActiveSpan(name, {
    kind: SpanKind.CLIENT,
    attributes: { 'db.system.name': 'redis', 'db.operation.name': name },
  }, async span => {
    try {
      return await run();
    } catch (error) {
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  });
}

export function createPublicCache(url, telemetry) {
  const namespace = `arena:public:${randomUUID()}`;
  const revisions = { live: 0, leaderboard: 0 };
  const pending = new Map();
  let liveVisibilityRevision = 0;
  let retryAt = 0;
  let closed = false;
  const client = url ? createClient({
    url,
    disableOfflineQueue: true,
    commandsQueueMaxLength: 32,
    commandOptions: { timeout: 75, rejectInFlight: true },
    socket: { connectTimeout: 1000, reconnectStrategy: false },
  }) : undefined;
  client?.on('error', () => { retryAt = Date.now() + 5000; });

  function readyClient() {
    if (!client || closed || Date.now() < retryAt) return null;
    if (client.isReady) return client;
    if (!client.isOpen) void client.connect().catch(() => { retryAt = Date.now() + 5000; });
    return null;
  }

  function read(list, variant, seconds, load) {
    const key = `${namespace}:${list}:${revisions[list]}:${variant}`;
    if (pending.has(key)) return pending.get(key);
    const operation = (async () => {
      const cache = readyClient();
      let status = client ? 'UNAVAILABLE' : 'BYPASS';
      if (cache) {
        try {
          const value = await traceCommand('GET', () => cache.get(key));
          if (value !== null) {
            const data = JSON.parse(value);
            telemetry.count('cache_hits');
            return { data, status: 'HIT' };
          }
          status = 'MISS';
          telemetry.count('cache_misses');
        } catch {
          retryAt = Date.now() + 5000;
          telemetry.count('cache_unavailable');
        }
      } else if (client) telemetry.count('cache_unavailable');
      const data = await load();
      if (readyClient()) {
        // An older key can expire on its own after a concurrent invalidation.
        const value = JSON.stringify(data);
        void traceCommand('SET', () => client.set(key, value, { expiration: { type: 'EX', value: seconds } }))
          .catch(() => { retryAt = Date.now() + 5000; telemetry.count('cache_unavailable'); });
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
    close() {
      closed = true;
      if (client?.isOpen) client.destroy();
    },
  };
}
