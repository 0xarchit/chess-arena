import { monitorEventLoopDelay } from 'node:perf_hooks';
import { ValueType } from '@opentelemetry/api';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { AggregationTemporality, DataPointType } from '@opentelemetry/sdk-metrics';
import {
  JsonLogsSerializer, JsonMetricsSerializer, ProtobufLogsSerializer, ProtobufMetricsSerializer,
} from '@opentelemetry/otlp-transformer';
import { rateLimitPolicies } from './rate-limit.js';
import { cacheAreaEvents, cacheAreas, cacheEvents } from './public-cache.js';

const bounds = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 3000, 10000, 30000, 60000];
const timings = [
  'move_ack', 'match_wait', 'timeout_delay', 'event_loop_delay', 'review_wait', 'rate_limit_valkey_latency',
  'cache_get_latency', 'cache_set_latency',
];
const gauges = ['match_queue_size', 'review_queue_size', 'match_candidate_checks'];
const counters = [
  'cache_hits', 'cache_misses', 'cache_unavailable',
  ...cacheAreas.flatMap(area => cacheAreaEvents.map(event => `cache_${area}_${event}`)),
  ...cacheEvents.map(event => `cache_${event}`),
  'rate_limit_valkey_errors', 'rate_limit_valkey_timeouts', 'rate_limit_fallback', 'rate_limit_recovery_unavailable',
  ...rateLimitPolicies.map(policy => `rate_limit_denied_${policy}`),
];
const timestamp = () => {
  const now = Date.now();
  return [Math.floor(now / 1000), (now % 1000) * 1_000_000];
};

function exporterHeaders(config) {
  const headers = new Headers();
  if (config.OTEL_AUTHORIZATION) headers.set('Authorization', config.OTEL_AUTHORIZATION);
  for (const entry of (config.ARENA_TELEMETRY_OTLP_HEADERS ?? '').split(',')) {
    if (!entry.trim()) continue;
    const equals = entry.indexOf('=');
    if (equals < 1) throw new Error('Invalid OTLP header');
    headers.set(entry.slice(0, equals).trim(), decodeURIComponent(entry.slice(equals + 1).trim()));
  }
  return headers;
}

export function createTelemetry(config) {
  const endpoint = config.ARENA_TELEMETRY_OTLP_ENDPOINT;
  const inactive = { observe() {}, count() {}, failure() {}, async close() {} };
  if (!endpoint) return inactive;
  const protocol = config.ARENA_TELEMETRY_OTLP_PROTOCOL ||
    (config.OTEL_AUTHORIZATION && !config.ARENA_TELEMETRY_OTLP_HEADERS ? 'http/json' : 'http/protobuf');
  if (!['http/protobuf', 'http/json'].includes(protocol)) {
    console.warn('Telemetry disabled. Use http/protobuf or http/json.');
    return inactive;
  }
  const protobuf = protocol === 'http/protobuf';
  let headers;
  try {
    headers = exporterHeaders(config);
    headers.set('Content-Type', protobuf ? 'application/x-protobuf' : 'application/json');
  } catch {
    console.warn('Telemetry disabled. Check the OTLP header format.');
    return inactive;
  }
  const base = `${endpoint.replace(/\/+$/, '')}/`;
  const metrics = new Map();
  const dirty = new Set();
  const errors = new Map();
  const eventLoop = monitorEventLoopDelay({ resolution: 25 });
  const resource = resourceFromAttributes({ 'service.name': config.OTEL_SERVICE_NAME ?? 'chess-arena' });
  const scope = { name: 'chess-arena' };
  const startedAt = timestamp();
  let timer;
  let exporting;
  let closed = false;

  function arm() {
    if (timer || closed) return;
    eventLoop.reset();
    eventLoop.enable();
    timer = setTimeout(() => { void flush(); }, 15000);
    timer.unref();
  }

  function observe(name, value) {
    const gauge = gauges.includes(name);
    if (closed || !Number.isFinite(value) || value < 0 || (!gauge && !timings.includes(name))) return;
    arm();
    dirty.add(name);
    if (gauge) {
      metrics.set(name, value);
      return;
    }
    const sample = metrics.get(name) ?? { count: 0, sum: 0, buckets: {
      boundaries: bounds, counts: Array(bounds.length + 1).fill(0),
    } };
    const bucket = bounds.findIndex(bound => value <= bound);
    sample.count++;
    sample.sum += value;
    sample.buckets.counts[bucket < 0 ? bounds.length : bucket]++;
    metrics.set(name, sample);
  }

  function count(name) {
    if (closed || !counters.includes(name)) return;
    arm();
    dirty.add(name);
    metrics.set(name, (metrics.get(name) ?? 0) + 1);
  }

  function failure(kind) {
    if (closed || !['deadline', 'matchmaking', 'analysis'].includes(kind)) return;
    arm();
    errors.set(kind, (errors.get(kind) ?? 0) + 1);
  }

  async function send(signal, serializer, data) {
    try {
      const response = await fetch(new URL(`v1/${signal}`, base), {
        method: 'POST', signal: AbortSignal.timeout(2000), redirect: 'error',
        headers, body: serializer.serializeRequest(data),
      });
      if (!response.ok) {
        console.warn('Telemetry export returned HTTP', response.status);
        await response.body?.cancel();
        return;
      }
      const body = new Uint8Array(await response.arrayBuffer());
      if (body.length) {
        const rejected = serializer.deserializeResponse(body)?.partialSuccess;
        if (Number(rejected?.rejectedDataPoints) > 0 || Number(rejected?.rejectedLogRecords) > 0) {
          console.warn('The telemetry receiver rejected part of a batch.');
        }
      }
    } catch (error) {
      console.warn('Telemetry export failed:', error.name);
    }
  }

  function flush() {
    if (exporting) return exporting;
    if (!timer) return;
    clearTimeout(timer);
    if (eventLoop.count > 0 && !closed) observe('event_loop_delay', eventLoop.percentile(95) / 1e6);
    eventLoop.disable();
    timer = undefined;
    const endTime = timestamp();
    const entries = [...dirty].map(name => {
      const gauge = gauges.includes(name);
      const counter = counters.includes(name);
      const scalar = gauge || counter;
      return {
        descriptor: { name: `arena.${name}`, description: '', unit: scalar ? '1' : 'ms', valueType: ValueType.DOUBLE },
        aggregationTemporality: AggregationTemporality.CUMULATIVE,
        dataPointType: scalar ? (counter ? DataPointType.SUM : DataPointType.GAUGE) : DataPointType.HISTOGRAM,
        ...(counter && { isMonotonic: true }),
        dataPoints: [{ startTime: startedAt, endTime, attributes: {},
          value: scalar ? metrics.get(name) : structuredClone(metrics.get(name)) }],
      };
    });
    const logRecords = [...errors].map(([kind, count]) => ({
      hrTime: endTime, hrTimeObserved: endTime, resource, instrumentationScope: scope,
      severityNumber: 17, severityText: 'ERROR', body: `Arena ${kind} failures`,
      attributes: { count }, droppedAttributesCount: 0,
    }));
    dirty.clear();
    errors.clear();
    exporting = Promise.all([
      entries.length && send('metrics', protobuf ? ProtobufMetricsSerializer : JsonMetricsSerializer,
        { resource, scopeMetrics: [{ scope, metrics: entries }] }),
      logRecords.length && send('logs', protobuf ? ProtobufLogsSerializer : JsonLogsSerializer, logRecords),
    ]).finally(() => { exporting = undefined; });
    return exporting;
  }

  async function close() {
    closed = true;
    await exporting;
    await flush();
  }

  return { observe, count, failure, close };
}
