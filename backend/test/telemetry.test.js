import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../src/config.js';
import { createTelemetry } from '../src/telemetry.js';

test('Railway trace settings are independent of the HTTPS metrics and logs collector', () => {
  const config = readConfig({
    MONGO_URI: 'mongodb://127.0.0.1/test',
    JWT_SECRET: 'integration-test-signing-key-at-least-32-characters',
    ARENA_TRACING_ENABLED: 'true',
    OTEL_EXPORTER_OTLP_ENDPOINT: 'http://railway-collector.internal:4318',
    OTEL_EXPORTER_OTLP_HEADERS: 'X-Test=trace',
    ARENA_TELEMETRY_OTLP_ENDPOINT: 'https://metrics.example.test/otlp',
    ARENA_TELEMETRY_OTLP_HEADERS: 'X-Test=metrics',
  });
  assert.equal(config.ARENA_TELEMETRY_OTLP_ENDPOINT, 'https://metrics.example.test/otlp');
  assert.equal(config.ARENA_TELEMETRY_OTLP_HEADERS, 'X-Test=metrics');
});

test('OTLP uses the configured protocol and decodes standard headers', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ path: url.pathname, ...init });
    return new Response(null);
  });
  for (const [protocol, mediaType] of [
    ['http/protobuf', 'application/x-protobuf'], ['http/json', 'application/json'],
  ]) {
    const telemetry = createTelemetry(readConfig({
      MONGO_URI: 'mongodb://127.0.0.1/test',
      JWT_SECRET: 'integration-test-signing-key-at-least-32-characters',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'https://otel.example.test/otlp',
      OTEL_EXPORTER_OTLP_PROTOCOL: protocol,
      OTEL_EXPORTER_OTLP_HEADERS: 'Authorization=Basic%20dGVzdA==,X-Source=local%2Ctest',
    }));
    telemetry.observe('move_ack', 23);
    telemetry.observe('cache_get_latency', 8);
    telemetry.count('cache_live_hit');
    telemetry.count('cache_set_error');
    telemetry.failure('analysis');
    await telemetry.close();
    const [metrics, logs] = requests.splice(0);
    assert.equal(metrics.path, '/otlp/v1/metrics');
    assert.equal(logs.path, '/otlp/v1/logs');
    for (const request of [metrics, logs]) {
      assert.equal(request.headers.get('authorization'), 'Basic dGVzdA==');
      assert.equal(request.headers.get('x-source'), 'local,test');
      assert.equal(request.headers.get('content-type'), mediaType);
      assert.ok(request.body.length > 25);
    }
    if (protocol === 'http/json') {
      const { resourceMetrics } = JSON.parse(new TextDecoder().decode(metrics.body));
      const exported = new Map(resourceMetrics[0].scopeMetrics[0].metrics.map(metric => [metric.name, metric]));
      const histogram = exported.get('arena.move_ack').histogram;
      assert.equal(Number(histogram.dataPoints[0].count), 1);
      assert.equal(histogram.dataPoints[0].sum, 23);
      assert.equal(exported.get('arena.cache_get_latency').histogram.dataPoints[0].sum, 8);
      assert.equal(exported.get('arena.cache_live_hit').sum.dataPoints[0].asDouble, 1);
      assert.equal(exported.get('arena.cache_set_error').sum.dataPoints[0].asDouble, 1);
    }
  }
});
