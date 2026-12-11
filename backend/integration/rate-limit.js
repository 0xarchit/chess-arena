import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createConnection, createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { createClient } from '@redis/client';
import { consumeQuotas } from '../src/rate-limit-store.js';
import { createRateLimits } from '../src/rate-limit.js';

const url = process.env.TEST_VALKEY_URL;

function quotaTest(t) {
  const counters = [];
  const config = {
    VALKEY_URL: url, RATE_LIMIT_NAMESPACE: randomUUID(), JWT_SECRET: randomUUID(),
  };
  const telemetry = { count: name => counters.push(name), observe() {} };
  function limiter(overrides) {
    const limits = createRateLimits({ ...config, ...overrides }, telemetry);
    t.after(() => limits.close());
    return limits;
  }
  function response() {
    const headers = new Headers();
    return { headers, locals: {}, set: (name, value) => headers.set(name, value) };
  }
  return { counters, limiter, response };
}

test('Valkey applies concurrent debits, switches to fallback, and resumes shared quotas', {
  skip: !url, timeout: 12000,
}, async t => {
  const { counters, limiter, response } = quotaTest(t);
  const valkey = new URL(url);
  assert.ok(['127.0.0.1', 'localhost'].includes(valkey.hostname), 'Use a local disposable Valkey instance.');
  const upstreamPort = Number(valkey.port || 6379);
  const sockets = new Set();
  let paused = false;
  const proxy = createServer(downstream => {
    const upstream = createConnection({ host: valkey.hostname, port: upstreamPort });
    sockets.add(downstream);
    downstream.on('close', () => { sockets.delete(downstream); upstream.destroy(); });
    upstream.on('close', () => downstream.destroy());
    downstream.on('error', () => {});
    upstream.on('error', () => {});
    downstream.pipe(upstream);
    upstream.on('data', chunk => { if (!paused) downstream.write(chunk); });
  });
  await new Promise((resolve, reject) => {
    proxy.on('error', reject);
    proxy.listen(0, '127.0.0.1', resolve);
  });
  t.after(async () => {
    for (const socket of sockets) socket.destroy();
    await new Promise(resolve => proxy.close(resolve));
  });
  valkey.hostname = '127.0.0.1';
  valkey.port = proxy.address().port;
  const first = limiter({ VALKEY_URL: valkey.href });
  const peer = limiter();
  const identity = randomUUID();
  const login = ['login', identity];

  const results = await Promise.allSettled(Array.from({ length: 8 }, (_, index) => {
    const instance = index % 2 ? first : peer;
    return instance.enforce(response(), login);
  }));
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 5);
  assert.ok(results.filter(result => result.status === 'rejected').every(result => result.reason.status === 429));
  assert.ok(!counters.includes('rate_limit_fallback'));
  first.close();
  const restarted = limiter({ VALKEY_URL: valkey.href });
  const afterRestart = response();
  await assert.rejects(restarted.enforce(afterRestart, login), { status: 429, code: 'RATE_LIMITED' });
  assert.ok(Number(afterRestart.headers.get('Retry-After')) > 0);

  const recipient = 'player@example.test';
  assert.equal(await restarted.recoveryEmail(response(), recipient), true);
  assert.equal(await peer.recoveryEmail(response(), recipient), false);
  paused = true;
  const fallback = response();
  await restarted.enforce(fallback, ['guest', identity]);
  assert.equal(fallback.locals.rateLimitFallback, true);
  assert.ok(counters.includes('rate_limit_valkey_timeouts'));
  assert.ok(counters.includes('rate_limit_fallback'));
  const blocked = response();
  await assert.rejects(restarted.recoveryEmail(blocked, recipient), { status: 503, code: 'RECOVERY_EMAIL_UNAVAILABLE' });
  assert.equal(blocked.headers.get('Retry-After'), '5');
  paused = false;

  await delay(5100);
  const recovered = response();
  await assert.rejects(restarted.enforce(recovered, login), { status: 429, code: 'RATE_LIMITED' });
  assert.equal(recovered.locals.rateLimitFallback, undefined);
});

test('Valkey expires buckets when they would refill and retains fixed windows', {
  skip: !url, timeout: 5000,
}, async t => {
  const valkey = new URL(url);
  assert.ok(['127.0.0.1', 'localhost'].includes(valkey.hostname), 'Use a local disposable Valkey instance.');
  const client = createClient({ url, socket: { reconnectStrategy: false, connectTimeout: 1000 } });
  t.after(() => { if (client.isOpen) client.destroy(); });
  await client.connect();
  const key = `arena:test:limit:${randomUUID()}`;
  const consume = (suffix, capacity, refill, period) => client.eval(consumeQuotas, {
    keys: [key + suffix], arguments: [capacity, refill, period].map(String),
  });

  assert.deepEqual(await consume(':tokens', 2, 4, 1000), [0, 0]);
  assert.deepEqual(await consume(':tokens', 2, 4, 1000), [0, 0]);
  const [tokenDenied, wait] = await consume(':tokens', 2, 4, 1000);
  assert.equal(tokenDenied, 1);
  assert.ok(wait > 0 && wait <= 250);
  await delay(520);
  assert.equal(await client.exists(key + ':tokens'), 0);

  assert.deepEqual(await consume(':window', 1, 0, 300), [0, 0]);
  const [windowDenied, reset] = await consume(':window', 1, 0, 300);
  assert.equal(windowDenied, 1);
  assert.ok(reset > 0 && reset <= 300);
  await delay(320);
  assert.deepEqual(await consume(':window', 1, 0, 300), [0, 0]);
});
