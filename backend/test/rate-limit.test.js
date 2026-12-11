import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalQuotaStore } from '../src/rate-limit-store.js';

test('token buckets refill continuously and keep fractional credits', () => {
  let time = 0;
  const consume = createLocalQuotaStore({ now: () => time });
  const bucket = { key: 'guest', capacity: 3, refill: 3, period: 1000 };
  for (let used = 0; used < 3; used++) assert.deepEqual(consume([bucket]), [0, 0]);
  assert.deepEqual(consume([bucket]), [1, 334]);
  time = 333;
  assert.deepEqual(consume([bucket]), [1, 1]);
  time = 334;
  assert.deepEqual(consume([bucket]), [0, 0]);
  time = 666;
  assert.deepEqual(consume([bucket]), [1, 1]);
  time = 667;
  assert.deepEqual(consume([bucket]), [0, 0]);
  time = 1667;
  for (let used = 0; used < 3; used++) assert.deepEqual(consume([bucket]), [0, 0]);
  assert.deepEqual(consume([bucket]), [1, 334]);
});

test('fixed windows expire and a full fallback store preserves active limits', () => {
  let time = 0;
  const consume = createLocalQuotaStore({ now: () => time, maxEntries: 1 });
  const bucket = { key: 'auth', capacity: 1, refill: 0, period: 3000 };
  const other = { ...bucket, key: 'other' };
  assert.deepEqual(consume([bucket]), [0, 0]);
  assert.deepEqual(consume([other]), [1, 1000]);
  time = 1000;
  assert.deepEqual(consume([bucket]), [1, 2000]);
  assert.deepEqual(consume([other]), [1, 1000]);
  time = 3000;
  assert.deepEqual(consume([other]), [0, 0]);
  assert.deepEqual(consume([other]), [1, 3000]);
});
