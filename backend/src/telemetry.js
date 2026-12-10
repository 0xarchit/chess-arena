import { monitorEventLoopDelay } from 'node:perf_hooks';

const bounds = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 3000, 10000, 30000, 60000];
const milliseconds = ['move_ack', 'match_wait', 'timeout_delay', 'event_loop_delay'];
const gauges = ['match_queue_size', 'review_queue_size'];
const timestamp = () => String(BigInt(Date.now()) * 1_000_000n);

export function createTelemetry(config) {
  const endpoint = config.OTEL_EXPORTER_OTLP_ENDPOINT;
  const authorization = config.OTEL_AUTHORIZATION;
  if (!endpoint || !authorization) return { observe() {}, failure() {}, async close() {} };
  const metrics = new Map();
  const errors = new Map();
  const eventLoop = monitorEventLoopDelay({ resolution: 25 });
  const resource = { attributes: [{ key: 'service.name', value: { stringValue: 'chess-arena' } }] };
  const scope = { name: 'chess-arena' };
  let startedAt;
  let timer;
  let exporting;
  let closed = false;

  function arm() {
    if (timer || closed) return;
    startedAt = timestamp();
    eventLoop.reset();
    eventLoop.enable();
    timer = setTimeout(() => { void flush(); }, 15000);
    timer.unref();
  }

  function observe(name, value) {
    if (closed || !Number.isFinite(value) || value < 0) return;
    arm();
    if (gauges.includes(name)) {
      metrics.set(name, { value });
      return;
    }
    if (!milliseconds.includes(name)) return;
    const sample = metrics.get(name) ?? { count: 0, sum: 0, bucketCounts: Array(bounds.length + 1).fill(0) };
    const bucket = bounds.findIndex(bound => value <= bound);
    sample.count++;
    sample.sum += value;
    sample.bucketCounts[bucket < 0 ? bounds.length : bucket]++;
    metrics.set(name, sample);
  }

  function failure(kind) {
    if (closed || !['deadline', 'matchmaking', 'analysis'].includes(kind)) return;
    arm();
    errors.set(kind, (errors.get(kind) ?? 0) + 1);
  }

  async function send(signal, body) {
    try {
      const response = await fetch(new URL(`v1/${signal}`, `${endpoint.replace(/\/+$/, '')}/`), {
        method: 'POST', signal: AbortSignal.timeout(2000),
        headers: { 'Content-Type': 'application/json', Authorization: authorization },
        body: JSON.stringify(body),
      });
      if (!response.ok) console.warn('Telemetry export returned HTTP', response.status);
      await response.body?.cancel();
    } catch (error) {
      console.warn('Telemetry export failed:', error.name);
    }
  }

  function flush() {
    if (exporting) return exporting;
    if (!timer) return;
    clearTimeout(timer);
    const lag = eventLoop.count > 0 ? eventLoop.percentile(95) / 1e6 : null;
    if (lag !== null && !closed) observe('event_loop_delay', lag);
    eventLoop.disable();
    timer = undefined;
    const timeUnixNano = timestamp();
    const entries = [...metrics].map(([name, data]) => {
      const metric = { name: `arena.${name}`, unit: gauges.includes(name) ? '1' : 'ms' };
      if (gauges.includes(name)) {
        return { ...metric, gauge: { dataPoints: [{ timeUnixNano, asDouble: data.value }] } };
      }
      return { ...metric, histogram: { aggregationTemporality: 1, dataPoints: [{
        timeUnixNano, startTimeUnixNano: startedAt, count: String(data.count), sum: data.sum,
        explicitBounds: bounds, bucketCounts: data.bucketCounts.map(String),
      }] } };
    });
    const logRecords = [...errors].map(([kind, count]) => ({
      timeUnixNano, severityNumber: 17, severityText: 'ERROR',
      body: { stringValue: `Arena ${kind} failures` },
      attributes: [{ key: 'count', value: { intValue: String(count) } }],
    }));
    metrics.clear();
    errors.clear();
    exporting = Promise.all([
      entries.length && send('metrics', { resourceMetrics: [{ resource, scopeMetrics: [{ scope, metrics: entries }] }] }),
      logRecords.length && send('logs', { resourceLogs: [{ resource, scopeLogs: [{ scope, logRecords }] }] }),
    ]).finally(() => { exporting = undefined; });
    return exporting;
  }

  async function close() {
    closed = true;
    await exporting;
    await flush();
  }

  return { observe, failure, close };
}
