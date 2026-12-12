import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { createClient } from '@redis/client';
import { createPublicCache } from '../src/public-cache.js';

const valkeyUrl = process.env.TEST_VALKEY_URL;

test('a failed background write leaves healthy public cache reads available', {
  skip: !valkeyUrl, timeout: 5000,
}, async t => {
  const url = new URL(valkeyUrl);
  assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname), 'Use a local disposable Valkey instance.');
  const admin = createClient({ url: url.href });
  await admin.connect();
  const username = `arena-cache-test-${randomUUID()}`;
  const password = randomUUID();
  t.after(async () => {
    try {
      await admin.sendCommand(['ACL', 'DELUSER', username]);
    } finally {
      await admin.quit();
    }
  });
  await admin.sendCommand(['ACL', 'SETUSER', username, 'on', `>${password}`, '~arena:public:*', '+@all']);
  url.username = username;
  url.password = password;
  const counts = [];
  const cache = createPublicCache(url.href, { count: name => counts.push(name), observe() {} });
  t.after(() => cache.close());
  const read = variant => cache.read('leaderboard', variant, 30, async () => ({ variant }));

  await read('warm');
  for (let attempt = 0; attempt < 20; attempt++) {
    if ((await read('warm')).status === 'HIT') break;
    await delay(25);
  }
  assert.equal((await read('warm')).status, 'HIT');
  await admin.sendCommand(['ACL', 'SETUSER', username, '-set']);
  assert.equal((await read('cold')).status, 'MISS');
  for (let attempt = 0; attempt < 20 && !counts.includes('cache_set_error'); attempt++) await delay(25);
  assert.ok(counts.includes('cache_set_error'));
  assert.equal((await read('warm')).status, 'HIT');
  assert.equal((await read('cold')).status, 'MISS');
});
