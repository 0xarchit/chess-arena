import assert from 'node:assert/strict';
import test from 'node:test';
import { createQueue } from '../src/matchmaking.js';

test('waiting counts distinct accounts in the same format and follows queue changes', async () => {
  const messages = [];
  const games = [];
  const queue = createQueue({
    async create(input) {
      games.push(input);
      return { id: 'game', white: input.first };
    },
  }, (socket, event, data) => messages.push({ socket, event, data }));
  const entry = (userId, rating, timeControl = '10+0') => ({
    userId, username: userId, timeControl, rated: true, rating,
  });
  const state = socket => messages.findLast(message => message.socket === socket && message.event === 'queue:state').data;
  const alice = entry('alice', 1200);
  await queue.join(alice, 'a1');
  await queue.join(alice, 'a2');
  await queue.join(entry('bob', 1200, '5+0'), 'b');
  assert.equal(state('a1').otherPlayers, 0);
  assert.equal(state('a2').otherPlayers, 0);
  assert.equal(state('b').otherPlayers, 0);

  await queue.join(entry('bob', 1700), 'b');
  assert.equal(state('a1').otherPlayers, 1);
  assert.equal(state('b').otherPlayers, 1);
  assert.equal((await queue.leave('alice', 'idle-tab')).left, false);
  await queue.leave('alice', 'a2', true);
  assert.equal(state('b').otherPlayers, 1);
  await queue.leave('bob', 'b');
  assert.equal(state('a1').otherPlayers, 0);
  assert.equal(games.length, 0);

  await queue.join(entry('bob', 1220), 'b');
  assert.deepEqual(games.map(game => game.label), ['10+0']);
  assert.deepEqual(messages.filter(message => message.event === 'match:found').map(message => message.socket).sort(), ['a1', 'b']);
  assert.equal((await queue.leave('alice', 'a1')).left, false);
});
