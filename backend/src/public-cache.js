import { randomUUID } from 'node:crypto';
import { TimeoutError, TimeoutReadError } from '@redis/client';
import { createValkeyConnection, traceValkey } from './valkey.js';

export const cacheAreas = ['live', 'leaderboard'];
export const cacheOutcomes = ['hit', 'miss', 'unavailable', 'bypass'];
export const cacheAreaEvents = [...cacheOutcomes, 'load', 'coalesced'];
export const cacheEvents = [
  'get_error', 'get_timeout', 'set_error', 'set_timeout',
  'connect_error', 'connect_timeout', 'socket_error', 'backoff', 'not_ready', 'invalid_value',
];
const aggregateOutcomes = { HIT: 'cache_hits', MISS: 'cache_misses', UNAVAILABLE: 'cache_unavailable' };
const backoffMs = 5000;
const commandFailure = (error) => error instanceof TimeoutError || error instanceof TimeoutReadError
  ? 'timeout' : 'error';

export function createPublicCache(url, telemetry) {
  const namespace = `arena:public:${randomUUID()}`;
  const revisions = { live: 0, leaderboard: 0 };
  const pending = new Map();
  const livePreviews = new Map();
  let writeRetryAt = 0;
  const connection = createValkeyConnection(url, { onFailure: event => telemetry.count(`cache_${event}`) });

  function read(list, variant, seconds, load) {
    const loadPage = () => {
      telemetry.count(`cache_${list}_load`);
      return load();
    };
    if (variant === undefined) return loadPage().then(data => ({ data, status: 'BYPASS' }));
    const key = `${namespace}:${list}:${revisions[list]}:${variant}`;
    if (pending.has(key)) {
      telemetry.count(`cache_${list}_coalesced`);
      return pending.get(key);
    }
    const operation = (async () => {
      const cache = connection.readyClient();
      let status = connection.configured ? 'UNAVAILABLE' : 'BYPASS';
      if (cache) {
        const started = performance.now();
        let value;
        try {
          value = await traceValkey('GET', () => cache.get(key));
          status = 'MISS';
        } catch (error) {
          connection.backoff();
          telemetry.count(`cache_get_${commandFailure(error)}`);
        } finally {
          telemetry.observe('cache_get_latency', performance.now() - started);
        }
        if (value != null) {
          try {
            return { data: JSON.parse(value), status: 'HIT' };
          } catch {
            telemetry.count('cache_invalid_value');
          }
        }
      } else if (connection.configured) {
        telemetry.count(connection.backingOff ? 'cache_backoff' : 'cache_not_ready');
      }
      const data = await loadPage();
      const writer = performance.now() >= writeRetryAt && connection.readyClient();
      if (writer) {
        // An older key can expire on its own after a concurrent invalidation.
        const value = JSON.stringify(data);
        const started = performance.now();
        void traceValkey('SET', () => writer.set(key, value, { expiration: { type: 'EX', value: seconds } }))
          .catch(error => {
            writeRetryAt = performance.now() + backoffMs;
            telemetry.count(`cache_set_${commandFailure(error)}`);
          })
          .finally(() => telemetry.observe('cache_set_latency', performance.now() - started));
      }
      return { data, status };
    })().finally(() => pending.delete(key));
    pending.set(key, operation);
    return operation;
  }

  function invalidate(list) {
    revisions[list]++;
    if (list === 'live') livePreviews.clear();
  }

  return {
    read,
    recordOutcome(list, status) {
      telemetry.count(`cache_${list}_${status.toLowerCase()}`);
      if (aggregateOutcomes[status]) telemetry.count(aggregateOutcomes[status]);
    },
    invalidate,
    get liveRevision() { return revisions.live; },
    updateLivePreview(game) {
      const id = String(game._id);
      if (livePreviews.size >= 256 && !livePreviews.has(id)) invalidate('live');
      const lastUci = game.moves.at(-1)?.uci;
      livePreviews.set(id, {
        fen: game.fen, turn: game.turn, moveNo: game.moves.length,
        positionRevision: game.takebacks.length, deadlineAt: game.deadlineAt,
        lastMove: lastUci ? { from: lastUci.slice(0, 2), to: lastUci.slice(2, 4) } : null,
      });
    },
    livePreview(item) {
      const preview = livePreviews.get(item.id);
      if (!preview || preview.positionRevision < item.positionRevision ||
        (preview.positionRevision === item.positionRevision && preview.moveNo <= item.moveNo)) return item;
      return { ...item, ...preview };
    },
    close: connection.close,
  };
}
