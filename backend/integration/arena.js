import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { io } from 'socket.io-client';
import { createArena } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { Game, connectDb, ModerationAudit, Rating, User } from '../src/db.js';
import { migrateDemoAdmin } from '../src/demo-admin.js';

const database = process.env.TEST_MONGO_URI;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function event(socket, name, match = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(name, receive);
      reject(new Error(`Timed out waiting for ${name}`));
    }, 6000);
    function receive(payload) {
      if (!match(payload)) return;
      clearTimeout(timer);
      socket.off(name, receive);
      resolve(payload);
    }
    socket.on(name, receive);
  });
}
async function emit(socket, name, body = {}) {
  return socket.timeout(6000).emitWithAck(name, body);
}

test('Chess Arena API, realtime, and transactional persistence', { skip: !database, timeout: 90000 }, async t => {
  const uri = new URL(database);
  assert.match(uri.pathname, /_test$/, 'Point TEST_MONGO_URI at a named test database.');
  uri.pathname = `/chess_arena_${randomUUID().replaceAll('-', '')}_test`;
  const config = readConfig({
    MONGO_URI: uri.href, JWT_SECRET: 'integration-test-secret-with-32-characters', ABORT_WINDOW_MS: '3000', ANALYSIS_DEPTH: '5',
    DEMO_PASSWORD: randomUUID(),
    MAILEROO_API_KEY: randomUUID(), MAILEROO_SENDER: 'no-reply@example.test',
    VALKEY_URL: process.env.TEST_VALKEY_URL, RATE_LIMIT_NAMESPACE: randomUUID(), TRUST_PROXY: '1',
  });
  await connectDb(config.MONGO_URI);
  const arena = createArena(config);
  const sockets = new Set();
  t.after(async () => {
    for (const socket of sockets) socket.disconnect();
    await arena.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await new Promise(resolve => arena.server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${arena.server.address().port}/api/v1`;
  const health = path => fetch(new URL(path, base));
  assert.equal((await health('/livez')).status, 200);
  assert.equal((await health('/readyz')).status, 503);
  const interrupted = await arena.games.create({ first: String(new mongoose.Types.ObjectId()), second: 'AI',
    label: '1+0', mode: 'AI', colour: 'w', aiLevel: 1 });
  await Game.updateOne({ _id: interrupted.id }, { deadlineAt: new Date(Date.now() - 1000) });
  await arena.start();
  assert.equal((await health('/readyz')).status, 200);
  assert.equal((await Game.findById(interrupted.id)).endReason, 'TIMEOUT');
  for (const path of ['/games/live', '/games/live?limit=5', '/leaderboard?limit=10']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    const cache = response.headers.get('x-arena-cache');
    if (config.VALKEY_URL && !path.includes('limit=5')) assert.ok(['MISS', 'UNAVAILABLE'].includes(cache));
    else assert.equal(cache, 'BYPASS');
    assert.equal((await response.json()).success, true);
  }
  async function request(path, { method = 'GET', body, token, headers = {} } = {}) {
    const response = await fetch(base + path, {
      method,
      headers: { ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text();
    return { status: response.status, body: data, cache: response.headers.get('x-arena-cache') };
  }
  async function register(username) {
    const result = await request('/auth/register', {
      method: 'POST', body: { username, email: `${username}@example.test`, password: 'demo-password' },
    });
    assert.equal(result.status, 201);
    return result.body.data;
  }
  async function connect(token) {
    const socket = io(base.replace('/api/v1', ''), { auth: token ? { token } : {}, transports: ['websocket'], autoConnect: false });
    sockets.add(socket);
    const connected = event(socket, 'connect');
    socket.connect();
    await connected;
    return socket;
  }

  const alice = await register('alice');
  const bob = await register('bob');
  const admin = await register('admin');
  await User.updateOne({ _id: admin.user.id }, { role: 'ADMIN' });
  await User.create({
    username: 'arena_admin', usernameKey: 'arena_admin', email: 'arena_admin@example.test', role: 'ADMIN',
    passwordHash: (await User.findById(admin.user.id).select('+passwordHash')).passwordHash,
  });
  const logInDemo = () => request('/auth/login', {
    method: 'POST', body: { email: 'arena_admin@example.test', password: 'demo-password', role: 'ADMIN' },
  });
  const legacyDemo = (await logInDemo()).body.data;
  await migrateDemoAdmin();
  const demoLogin = account => request('/auth/demo', { method: 'POST', body: { account } });
  assert.equal((await logInDemo()).status, 401);
  assert.equal((await demoLogin('arena_admin')).status, 404);
  const demoHash = await bcrypt.hash(config.DEMO_PASSWORD, 4);
  await User.updateOne({ usernameKey: 'arena_admin' }, { isDemo: true, passwordHash: demoHash });
  await User.create({
    username: 'arena_riya', usernameKey: 'arena_riya', email: 'arena_riya@example.test',
    isDemo: true, passwordHash: demoHash,
  });
  const demo = (await demoLogin('arena_admin')).body.data;
  assert.equal(demo.user.role, 'DEMO_ADMIN');
  assert.equal((await demoLogin('arena_riya')).body.data.user.role, 'PLAYER');
  assert.equal((await demoLogin('admin')).status, 404);
  assert.equal((await logInDemo()).status, 401);
  assert.equal((await request('/auth/me', { token: legacyDemo.accessToken })).status, 401);
  assert.equal((await request('/admin/stats', { token: demo.accessToken })).status, 403);
  assert.equal((await request(`/admin/users/${bob.user.id}`, {
    method: 'PATCH', token: demo.accessToken, body: { isBanned: true, reason: 'Sample action' },
  })).status, 403);
  assert.equal((await request('/admin/stats', { token: alice.accessToken })).status, 403);
  assert.equal((await request('/admin/stats', { token: admin.accessToken })).status, 200);
  for (const [username, role, expectedStatus] of [
    ['alice', 'PLAYER', 200], ['alice', 'ADMIN', 403],
    ['admin', 'ADMIN', 200], ['admin', 'PLAYER', 403],
  ]) {
    const result = await request('/auth/login', {
      method: 'POST', body: { email: `${username}@example.test`, password: 'demo-password', role },
    });
    assert.equal(result.status, expectedStatus);
    if (expectedStatus === 200) assert.equal(result.body.data.user.role, role);
    else assert.equal(result.body.error.code, 'WRONG_SIGN_IN');
  }

  const a = await connect(alice.accessToken);
  let b = await connect(bob.accessToken);
  const friendUpdates = status => Promise.all([a, b].map(socket =>
    event(socket, 'friends:changed', change => change.status === status)));
  const pendingUpdates = friendUpdates('PENDING');
  const friendRequest = await request('/friends/requests', {
    method: 'POST', token: alice.accessToken, body: { username: 'Bob' },
  });
  assert.equal(friendRequest.status, 200);
  const friendshipId = friendRequest.body.data.id;
  assert.deepEqual(await pendingUpdates, Array(2).fill({ id: friendshipId, status: 'PENDING' }));
  assert.equal((await request(`/friends/${friendshipId}`, { method: 'DELETE', token: bob.accessToken })).status, 404);
  const incoming = await request('/friends?status=INCOMING', { token: bob.accessToken });
  assert.deepEqual(incoming.body.data.items.map(({ id, player }) => ({ id, player })), [
    { id: friendshipId, player: { id: alice.user.id, username: 'alice' } },
  ]);
  const crossRequest = await request('/friends/requests', {
    method: 'POST', token: bob.accessToken, body: { username: 'alice' },
  });
  assert.equal(crossRequest.body.data.id, friendshipId);
  assert.equal(crossRequest.body.data.direction, 'INCOMING');
  const friendAccept = `/friends/requests/${friendshipId}/accept`;
  assert.equal((await request(friendAccept, { method: 'PATCH', token: alice.accessToken })).status, 404);
  const acceptedUpdates = friendUpdates('ACCEPTED');
  const acceptedFriend = await request(friendAccept, { method: 'PATCH', token: bob.accessToken });
  assert.equal(acceptedFriend.body.data.status, 'ACCEPTED');
  assert.deepEqual(await acceptedUpdates, Array(2).fill({ id: friendshipId, status: 'ACCEPTED' }));
  const friendRetry = await request(friendAccept, { method: 'PATCH', token: bob.accessToken });
  assert.equal(friendRetry.body.data.updatedAt, acceptedFriend.body.data.updatedAt);
  const friends = await request('/friends', { token: alice.accessToken });
  assert.deepEqual(friends.body.data.items.map(item => item.player.username), ['bob']);

  const recipientFriends = await request('/friends', { token: bob.accessToken });
  assert.deepEqual(recipientFriends.body.data.items.map(item => item.player.username), ['alice']);
  const outsider = await register('other_player');
  assert.equal((await request(`/friends/${friendshipId}`, { method: 'DELETE', token: outsider.accessToken })).status, 404);
  async function removeAndCheck(id, token) {
    const removedUpdates = friendUpdates('REMOVED');
    assert.equal((await request(`/friends/${id}`, { method: 'DELETE', token })).status, 200);
    assert.deepEqual(await removedUpdates, Array(2).fill({ id, status: 'REMOVED' }));
    for (const member of [alice, bob]) {
      assert.equal((await request('/friends', { token: member.accessToken })).body.data.total, 0);
    }
  }
  await removeAndCheck(friendshipId, bob.accessToken);
  const nextFriend = await request('/friends/requests', { method: 'POST', token: alice.accessToken, body: { username: 'bob' } });
  const nextId = nextFriend.body.data.id;
  assert.equal((await request(`/friends/requests/${nextId}/accept`, { method: 'PATCH', token: bob.accessToken })).status, 200);
  await removeAndCheck(nextId, alice.accessToken);
  const spectator = await connect();
  const aMatch = event(a, 'match:found');
  const bMatch = event(b, 'match:found');
  assert.equal((await emit(a, 'queue:join', { timeControl: '3+2' })).data.queued, true);
  assert.equal((await emit(b, 'queue:join', { timeControl: '3+2' })).success, true);
  const match = await aMatch;
  const gameId = match.gameId;
  const gamePath = `/games/${gameId}`;
  const consent = (id, token, allowed) => request(`/games/${id}/visibility`, {
    method: 'PATCH', token, body: { allowed },
  });
  assert.notEqual(match.colour, (await bMatch).colour);
  await emit(a, 'game:join', { gameId });
  const activated = event(a, 'game:state', state => state.id === gameId && state.status === 'ACTIVE');
  await emit(b, 'game:join', { gameId });
  assert.deepEqual((await activated).chat, []);
  assert.equal((await request('/games/active')).status, 401);
  const active = await request('/games/active?mode=MATCHMAKING', { token: alice.accessToken });
  assert.deepEqual(active.body.data.items.map(({ id, colour }) => ({ id, colour })), [{ id: gameId, colour: match.colour }]);
  await Game.updateOne({ _id: gameId }, { $unset: { spectatorConsent: 1 } });
  for (const token of [undefined, outsider.accessToken]) {
    assert.equal((await request(gamePath, { token })).status, 404);
    assert.equal((await request(`${gamePath}/pgn`, { token })).status, 404);
  }
  for (const token of [alice.accessToken, bob.accessToken]) {
    const { visibility, chat } = (await request(gamePath, { token })).body.data;
    assert.equal(chat, undefined);
    assert.deepEqual(visibility,
      { public: false, optedIn: false, opponentOptedIn: false, revision: 0 });
  }
  assert.equal((await request(gamePath, { token: admin.accessToken })).status, 200);
  assert.equal((await request(`${gamePath}/analysis`, { token: outsider.accessToken })).status, 404);
  assert.equal((await request(`${gamePath}/analysis`, { method: 'POST', token: outsider.accessToken })).status, 404);
  assert.equal((await request(`${gamePath}/summary`, { token: outsider.accessToken })).status, 404);
  assert.equal((await request('/coach/explain', {
    method: 'POST', token: outsider.accessToken, body: { gameId, ply: 1 },
  })).status, 404);
  assert.equal((await consent(gameId, outsider.accessToken, true)).status, 403);
  assert.equal((await consent(gameId, alice.accessToken, 'true')).status, 400);
  assert.equal((await request('/games/live')).body.data.total, 0);
  assert.equal((await emit(spectator, 'watch:join', { gameId })).error.code, 'NOT_FOUND');
  assert.equal((await consent(gameId, alice.accessToken, true)).body.data.public, false);
  assert.equal((await request(`/games/${gameId.toUpperCase()}`)).status, 404);
  const shared = event(a, 'game:visibility', state => state.gameId === gameId && state.public);
  assert.equal((await consent(gameId, bob.accessToken, true)).body.data.public, true);
  assert.equal((await shared).opponentOptedIn, true);
  assert.deepEqual((await request(gamePath)).body.data.visibility, { public: true });
  const matchingLive = await request('/games/live?search=BOB&sort=createdAt');
  assert.deepEqual(matchingLive.body.data.items.map(({ id }) => id), [gameId]);
  assert.equal((await request('/games/live?search=missing')).body.data.total, 0);
  assert.ok((await emit(spectator, 'watch:join', { gameId })).success);
  await request('/games/live');
  if (config.VALKEY_URL) assert.equal((await request('/games/live')).cache, 'HIT');
  assert.equal((await emit(spectator, 'game:move', { gameId, uci: 'e2e4', moveNo: 1 })).error.code, 'UNAUTHENTICATED');
  const white = match.colour === 'w' ? a : b;
  const other = white === a ? b : a;
  const firstMove = event(spectator, 'game:moved');
  assert.equal((await emit(other, 'game:move', { gameId, uci: 'e7e5', moveNo: 1 })).error.code, 'NOT_YOUR_TURN');
  assert.equal((await emit(white, 'game:move', { gameId, uci: 'e2e5', moveNo: 1 })).error.code, 'ILLEGAL_MOVE');
  assert.ok((await emit(white, 'game:move', { gameId, uci: 'e2e4', moveNo: 1 })).success);
  const confirmedMove = await firstMove;
  assert.equal(confirmedMove.clocks.w, 182000);
  const livePage = await request('/games/live');
  if (config.VALKEY_URL) assert.equal(livePage.cache, 'HIT');
  const liveGame = livePage.body.data.items.find(item => item.id === gameId);
  assert.equal(liveGame.fen, confirmedMove.fen);
  assert.equal(liveGame.turn, 'b');
  assert.equal(liveGame.moveNo, 1);
  assert.equal(liveGame.viewers, 1);
  assert.deepEqual(liveGame.lastMove, { from: 'e2', to: 'e4' });
  assert.equal(Object.hasOwn(liveGame, 'moves'), false);
  assert.equal(Object.hasOwn(liveGame, 'chat'), false);
  assert.equal((await emit(other, 'game:move', { gameId, uci: 'e7e5', moveNo: 1 })).error.code, 'STALE_MOVE');
  await emit(a, 'chat:message', { gameId, text: '<b>shit</b>' });
  const offline = event(a, 'opponent:status', data => !data.connected);
  b.disconnect();
  assert.ok((await offline).claimAt);
  assert.equal((await emit(a, 'game:claim-win', { gameId })).error.code, 'CONFLICT');
  b = await connect(bob.accessToken);
  const restored = event(b, 'game:state', state => state.id === gameId);
  await emit(b, 'game:join', { gameId });
  const rejoined = await restored;
  assert.equal(rejoined.chat[0].text, '&lt;b&gt;****&lt;/b&gt;');
  assert.equal(rejoined.fen, (await firstMove).fen);
  assert.deepEqual(rejoined.moves.map(move => move.san), ['e4']);
  assert.equal(rejoined.clocks.w, 182000);
  assert.ok(rejoined.clocks.b < 180000);
  const mute = await emit(a, 'chat:mute', { gameId, muted: true });
  assert.deepEqual(mute.data, { muted: true });
  let mutedDelivery = false;
  const receivedMuted = () => { mutedDelivery = true; };
  a.on('chat:message', receivedMuted);
  const heardByBob = event(b, 'chat:message', message => message.gameId === gameId);
  assert.ok((await emit(b, 'chat:message', { gameId, text: 'Still talking' })).success);
  assert.equal((await heardByBob).text, 'Still talking');
  const mutedTab = await connect(alice.accessToken);
  const mutedSnapshot = event(mutedTab, 'game:state', state => state.id === gameId);
  assert.ok((await emit(mutedTab, 'game:join', { gameId })).success);
  const mutedState = await mutedSnapshot;
  assert.equal(mutedState.chatMuted, true);
  assert.deepEqual(mutedState.chat, []);
  assert.equal(mutedDelivery, false);
  a.off('chat:message', receivedMuted);
  const restoredChat = await emit(a, 'chat:mute', { gameId, muted: false });
  assert.equal(restoredChat.data.chat.at(-1).text, 'Still talking');
  mutedTab.disconnect();
  const over = event(a, 'game:over');
  assert.equal((await emit(a, 'game:takeback-request', { gameId })).error.code, 'CONFLICT');
  assert.ok((await emit(b, 'game:resign', { gameId })).success);
  assert.equal((await over).reason, 'RESIGN');
  assert.equal((await request('/games/active', { token: alice.accessToken })).body.data.total, 0);
  const rating = (await request('/users/alice')).body.data.ratings.blitz;
  assert.equal(rating, 1216);
  const pgn = await request(`/games/${gameId}/pgn`);
  assert.match(pgn.body, /1\. e4/);
  assert.equal((await request('/users/alice/games')).body.data.items[0].id, gameId);
  assert.equal((await request('/users/alice')).body.data.ratingHistory.blitz[0].gameId, gameId);
  const revoked = event(spectator, 'watch:revoked', state => state.gameId === gameId);
  assert.equal((await consent(gameId, alice.accessToken, false)).body.data.public, false);
  await revoked;
  assert.equal((await emit(spectator, 'watch:join', { gameId })).error.code, 'NOT_FOUND');
  assert.equal((await request('/users/alice/games')).body.data.total, 0);
  assert.equal((await request('/users/alice/games', { token: alice.accessToken })).body.data.items[0].id, gameId);
  assert.equal((await request('/users/alice')).body.data.ratingHistory.blitz[0].gameId, undefined);
  assert.equal((await request('/users/alice', { token: alice.accessToken })).body.data.ratingHistory.blitz[0].gameId, gameId);
  assert.equal((await request(`${gamePath}/pgn`)).status, 404);
  assert.equal((await request(`${gamePath}/pgn`, { token: bob.accessToken })).status, 200);

  const report = await request('/reports', {
    method: 'POST', token: alice.accessToken, body: { gameId, reportedId: bob.user.id, reason: 'Suspected cheating' },
  });
  assert.equal(report.status, 201);
  const reportId = report.body.data.id;
  const decisions = await Promise.all(['UPHELD', 'DISMISSED'].map(status => request(`/admin/reports/${reportId}`, {
    method: 'PATCH', token: admin.accessToken, body: { status, reason: 'Reviewed game evidence' },
  })));
  assert.deepEqual(decisions.map(res => res.status).sort(), [200, 409]);
  assert.equal(await ModerationAudit.countDocuments({ targetId: reportId }), 1);
  const cases = await request('/admin/reports', { token: admin.accessToken });
  assert.equal(cases.body.data.items[0].reportedName, 'bob');
  assert.equal(cases.body.data.items[0].reviewerName, 'admin');
  const voidGame = () => request(`/admin/games/${gameId}/void`, {
    method: 'PATCH', token: admin.accessToken, body: { reason: 'Reviewed game evidence' },
  });
  const voidResult = await voidGame();
  assert.equal(voidResult.body.data.status, 'VOIDED');
  assert.equal((await voidGame()).body.data.status, 'VOIDED');
  assert.equal(await ModerationAudit.countDocuments({ targetId: gameId }), 1);
  assert.equal((await request('/users/alice')).body.data.ratings.blitz, 1200);
  assert.equal((await request('/users/alice')).body.data.ratingHistory.blitz.length, 0);

  const challenge = await request('/challenges', {
    method: 'POST', token: alice.accessToken, body: { timeControl: '1+0', colour: 'w', rated: false, to: 'bob' },
  });
  for (const [decision, expected, actor, observer] of [
    ['cancel', 'CANCELLED', alice, b],
    ['decline', 'DECLINED', bob, a],
  ]) {
    const invitation = await request('/challenges', {
      method: 'POST', token: alice.accessToken, body: { timeControl: '3+2', colour: 'random', to: 'bob' },
    });
    const closedToken = invitation.body.data.token;
    const path = `/challenges/${closedToken}`;
    const closed = event(observer, 'challenge:closed', state => state.token === closedToken);
    const result = await request(`${path}/${decision}`, { method: 'POST', token: actor.accessToken });
    assert.deepEqual(result.body.data, { token: closedToken, status: expected });
    assert.deepEqual(await closed, result.body.data);
    assert.equal((await request(`${path}/accept`, { method: 'POST', token: bob.accessToken })).status, 410);
  }
  const inbox = await request('/challenges', { token: bob.accessToken });
  assert.deepEqual(inbox.body.data.items.map(({ token, from }) => [token, from.username]), [
    [challenge.body.data.token, 'alice'],
  ]);
  assert.equal((await request('/challenges?direction=OUTGOING', { token: alice.accessToken })).body.data.total, 1);
  assert.equal((await request('/challenges', { token: alice.accessToken })).body.data.total, 0);
  const challengePath = `/challenges/${challenge.body.data.token}/accept`;
  const accepted = await request(challengePath, { method: 'POST', token: bob.accessToken });
  const challengeId = accepted.body.data.gameId;
  assert.equal(accepted.body.data.colour, 'b');
  assert.equal((await request('/challenges', { token: bob.accessToken })).body.data.total, 0);
  assert.equal((await request(challengePath, { method: 'POST', token: bob.accessToken })).body.data.gameId, challengeId);
  const invitePath = `/challenges/${challenge.body.data.token}`;
  assert.equal((await request(invitePath)).status, 410);
  assert.equal((await request(invitePath, { token: outsider.accessToken })).status, 410);
  assert.equal((await request(invitePath, { token: alice.accessToken })).body.data.gameId, challengeId);
  await emit(a, 'game:join', { gameId: challengeId });
  await emit(b, 'game:join', { gameId: challengeId });
  assert.equal((await request(`/games/${challengeId}`)).status, 404);
  await consent(challengeId, alice.accessToken, true);
  await consent(challengeId, bob.accessToken, true);
  await emit(a, 'game:move', { gameId: challengeId, uci: 'd2d4', moveNo: 1 });
  const timeout = event(a, 'game:over', value => value.gameId === challengeId);
  await Game.updateOne({ _id: challengeId }, {
    $set: { 'clocks.bMs': 1, 'clocks.lastMoveAt': new Date(Date.now() - 2000), deadlineAt: new Date(Date.now() - 1000) },
  });
  arena.games.trackDeadline(await Game.findById(challengeId));
  assert.equal((await timeout).reason, 'TIMEOUT');

  assert.ok((await emit(a, 'game:rematch', { gameId: challengeId })).success);
  const rematched = event(a, 'match:found', value => value.rematchOf === challengeId);
  assert.ok((await emit(b, 'game:rematch', { gameId: challengeId })).success);
  const { gameId: rematchId } = await rematched;
  assert.equal((await request(`/games/${rematchId}`)).status, 404);
  assert.equal((await request(`/games/${challengeId}`)).body.data.rematchGameId, undefined);
  await emit(a, 'game:join', { gameId: rematchId });
  await emit(b, 'game:join', { gameId: rematchId });
  assert.ok((await emit(b, 'game:move', { gameId: rematchId, uci: 'd2d4', moveNo: 1 })).success);
  const requestEvent = event(a, 'game:takeback-request', payload => payload.gameId === rematchId);
  const takeback = await emit(b, 'game:takeback-request', { gameId: rematchId });
  assert.equal(takeback.success, true);
  const offerId = takeback.data.offer.id;
  assert.equal((await requestEvent).offer.id, offerId);
  const takebackInput = { gameId: rematchId, offerId };
  assert.equal((await emit(b, 'game:takeback-accept', takebackInput)).error.code, 'CONFLICT');
  assert.ok((await emit(b, 'chat:message', { gameId: rematchId, text: 'Takeback?' })).success);
  assert.ok((await emit(b, 'chat:mute', { gameId: rematchId, muted: true })).success);
  const rematchTab = await connect(bob.accessToken);
  assert.ok((await emit(rematchTab, 'game:join', { gameId: rematchId })).success);
  const consents = await Promise.all([consent(rematchId, alice.accessToken, true), consent(rematchId, bob.accessToken, true)]);
  assert.deepEqual(consents.map(result => result.status), [200, 200]);
  assert.equal(consents.filter(result => result.body.data.public).length, 1);
  const rematchViewer = await connect();
  const watchRematch = () => emit(rematchViewer, 'watch:join', { gameId: rematchId });
  assert.equal((await watchRematch()).success, true);
  const liveCacheBefore = await request('/games/live');
  assert.ok(liveCacheBefore.body.data.items.some(({ id }) => id === rematchId));
  const revokedLive = event(rematchViewer, 'watch:revoked', state => state.gameId === rematchId);
  const emptyAudience = event(a, 'watch:viewers', state => state.gameId === rematchId && state.viewers === 0);
  assert.equal((await consent(rematchId.toUpperCase(), bob.accessToken, false)).body.data.public, false);
  await Promise.all([revokedLive, emptyAudience]);
  assert.equal((await request('/games/live')).body.data.items.some(({ id }) => id === rematchId), false);
  assert.equal((await request('/games/live?limit=3')).body.data.items.some(({ id }) => id === rematchId), false);
  assert.equal((await watchRematch()).error.code, 'NOT_FOUND');
  assert.equal((await consent(rematchId, bob.accessToken, true)).body.data.public, true);
  assert.equal((await watchRematch()).success, true);
  await request('/games/live');
  if (config.VALKEY_URL) assert.equal((await request('/games/live')).cache, 'HIT');
  const restoredPosition = event(a, 'game:state', state => state.id === rematchId && state.positionRevision === 1);
  const restoredOnOtherTab = event(rematchTab, 'game:state', state => state.id === rematchId && state.positionRevision === 1);
  const restoredForSpectator = event(rematchViewer, 'game:state', state => state.id === rematchId && state.positionRevision === 1);
  assert.ok((await emit(a, 'game:takeback-accept', takebackInput)).success);
  const [reset, otherTab, watchState] = await Promise.all([restoredPosition, restoredOnOtherTab, restoredForSpectator]);
  assert.deepEqual(otherTab.clocks, reset.clocks);
  assert.deepEqual(watchState.clocks, reset.clocks);
  assert.equal(otherTab.serverTs, reset.serverTs);
  assert.equal(watchState.fen, reset.fen);
  assert.equal(reset.chat.at(-1).text, 'Takeback?');
  assert.deepEqual(otherTab.chat, []);
  assert.equal(watchState.chat, undefined);
  rematchTab.disconnect();
  assert.equal(reset.fen, reset.initialFen);
  assert.equal(reset.moveNo, 0);
  const liveAfterTakeback = await request('/games/live');
  if (config.VALKEY_URL) assert.equal(liveAfterTakeback.cache, 'HIT');
  const preview = liveAfterTakeback.body.data.items.find(item => item.id === rematchId);
  assert.equal(preview.fen, reset.fen);
  assert.equal(preview.moveNo, 0);
  assert.equal(preview.lastMove, null);
  assert.equal(reset.turn, 'w');
  assert.equal(reset.clockRunning, true);
  assert.equal(reset.takebackOffer, null);
  assert.equal(reset.clocks.b, 60000);
  assert.equal((await emit(b, 'game:move', { gameId: rematchId, uci: 'd2d4', moveNo: 1 })).error.code, 'STALE_MOVE');
  assert.ok((await emit(b, 'game:move', { gameId: rematchId, uci: 'e2e4', moveNo: 1, positionRevision: 1 })).success);
  const draw = event(a, 'game:over', value => value.gameId === rematchId);
  assert.ok((await emit(a, 'game:draw-offer', { gameId: rematchId })).success);
  assert.ok((await emit(b, 'game:draw-accept', { gameId: rematchId })).success);
  assert.equal((await draw).reason, 'AGREEMENT');
  const casualStats = (await request('/users/alice')).body.data;
  assert.deepEqual(casualStats.stats.bullet, { wins: 1, losses: 0, draws: 1 });
  assert.equal(casualStats.ratings.bullet, 1200);

  const token = alice.accessToken;
  const ai = await request('/games/ai', { method: 'POST', token, body: { level: 3, colour: 'w', timeControl: '5+0' } });
  assert.equal(ai.status, 201);
  const aiId = ai.body.data.id;
  const aiMove = (uci, moveNo) => request(`/games/ai/${aiId}/moves`, { method: 'POST', token, body: { uci, moveNo } });
  for (const [index, uci] of ['f2f3', 'e7e5', 'g2g4', 'd8h4'].entries()) {
    const result = await aiMove(uci, index + 1);
    assert.equal(result.status, 200);
    if (index === 0) {
      const retried = await aiMove(uci, 1);
      assert.equal(retried.status, 200);
      assert.equal(retried.body.data.moveNo, 1);
      assert.equal(retried.body.data.deadlineAt, result.body.data.deadlineAt);
      assert.equal((await aiMove('e2e4', 1)).body.error.code, 'STALE_MOVE');
    }
    if (index === 3) assert.equal(result.body.data.reason, 'CHECKMATE');
  }
  const finishedRetry = await aiMove('d8h4', 4);
  assert.equal(finishedRetry.status, 200);
  assert.equal(finishedRetry.body.data.moveNo, 4);
  assert.equal(finishedRetry.body.data.reason, 'CHECKMATE');
  const user = (await request('/users/alice')).body.data;
  assert.equal(user.stats.vsAI.losses, 1);
  assert.equal(user.ratings.blitz, 1200);
  const aiHistory = await request('/users/alice/games?search=STOCKFISH', { token });
  assert.deepEqual(aiHistory.body.data.items.map(({ id }) => id), [aiId]);
  assert.equal((await request('/users/alice/games?search=alice')).body.data.total, 0);
  assert.equal((await request('/users/alice/games?search=Bob&mode=CHALLENGE')).body.data.total, 2);
  const analysisPath = `/games/${aiId}/analysis`;
  assert.equal((await request(analysisPath, { token })).status, 404);
  assert.equal((await request(analysisPath, { method: 'POST', token })).status, 202);
  let review;
  for (let attempt = 0; attempt < 60; attempt++) {
    review = (await request(analysisPath, { token })).body.data;
    if (review.status === 'READY') break;
    await delay(100);
  }
  assert.equal(review.status, 'READY');
  assert.equal(review.evals.length, 5);
  const coach = await request('/coach/explain', { method: 'POST', token, body: { gameId: aiId, ply: 1 } });
  assert.equal(coach.status, 200);
  assert.equal(coach.body.data.source, 'engine');
  const mateCoach = await request('/coach/explain', { method: 'POST', token, body: { gameId: aiId, ply: 3 } });
  assert.deepEqual(mateCoach.body.data.facts.reply, { san: 'Qh4#', captures: null, checkmate: true });
  assert.match(mateCoach.body.data.explanation, /checkmate with Qh4#/);
  assert.equal((await request(`/games/${aiId}/summary`, { token })).body.data.moments.length, 3);
  assert.equal((await request('/puzzles', { token })).status, 200);

  const timedAi = await request('/games/ai', {
    method: 'POST', token, body: { level: 2, colour: 'w', timeControl: '1+0' },
  });
  const timedAiId = timedAi.body.data.id;
  const otherPlayer = await connect(bob.accessToken);
  assert.equal((await emit(otherPlayer, 'game:join', { gameId: timedAiId })).error.code, 'FORBIDDEN');
  const aiViewer = await connect();
  assert.equal((await emit(aiViewer, 'watch:join', { gameId: timedAiId })).error.code, 'NOT_FOUND');
  assert.equal((await request(`/games/${timedAiId}`, { token: admin.accessToken })).status, 404);
  assert.equal((await request(`/games/${timedAiId}`, { token })).status, 200);
  assert.equal((await consent(timedAiId, token, true)).status, 403);
  const aiOwner = await connect(token);
  const aiState = event(aiOwner, 'game:state', state => state.id === timedAiId);
  assert.ok((await emit(aiOwner, 'game:join', { gameId: timedAiId })).success);
  assert.equal((await aiState).colour, 'w');
  const aiOver = event(aiOwner, 'game:over', state => state.gameId === timedAiId);
  await Game.updateOne({ _id: timedAiId }, {
    $set: { 'clocks.wMs': 1, 'clocks.lastMoveAt': new Date(Date.now() - 2000), deadlineAt: new Date(Date.now() - 1000) },
  });
  arena.games.trackDeadline(await Game.findById(timedAiId));
  assert.equal((await aiOver).reason, 'TIMEOUT');

  const disconnected = event(b, 'disconnect');
  const ban = await request(`/admin/users/${bob.user.id}`, {
    method: 'PATCH', token: admin.accessToken, body: { isBanned: true, reason: 'Reviewed account activity' },
  });
  assert.equal(ban.status, 200);
  const bannedAccounts = await request('/admin/users?state=banned&search=bo', { token: admin.accessToken });
  assert.deepEqual(bannedAccounts.body.data.items.map(user => user.username), ['bob']);
  await disconnected;
  assert.equal((await request('/auth/me', { token: bob.accessToken })).status, 403);
  const oldSocket = event(aiOwner, 'disconnect');
  const rotate = refreshToken => request('/auth/refresh', { method: 'POST', body: { refreshToken } });
  const rotations = await Promise.all([rotate(alice.refreshToken), rotate(alice.refreshToken)]);
  assert.deepEqual(rotations.map(result => result.status).sort(), [200, 401]);
  const fresh = rotations.find(result => result.status === 200).body.data;
  await oldSocket;
  assert.equal((await request('/auth/me', { token })).status, 401);
  assert.equal((await request('/auth/me', { token: fresh.accessToken })).status, 200);
  assert.equal((await rotate(alice.refreshToken)).status, 401);
  assert.equal((await request('/auth/logout', { method: 'POST', token: fresh.accessToken })).status, 200);
  assert.equal((await request('/auth/me', { token: fresh.accessToken })).status, 401);
  assert.equal((await rotate(fresh.refreshToken)).status, 401);

  const owner = await register('account_owner');
  const opponent = await register('account_opponent');
  const ownerSocket = await connect(owner.accessToken);
  const outbound = [];
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (url, options) => {
    if (url !== 'https://smtp.maileroo.com/api/v2/emails') return originalFetch(url, options);
    outbound.push({ method: options.method, key: options.headers['X-Api-Key'], body: JSON.parse(options.body) });
    return Promise.resolve(Response.json({ success: true, data: { reference_id: '1234567890abcdef12345678' } }));
  });
  const requestEmail = email => request('/auth/recovery/email', { method: 'POST', body: { email } });
  assert.deepEqual((await request('/auth/recovery/options')).body.data, { email: true });
  const unknownEmail = await requestEmail('unknown@example.test');
  assert.equal(unknownEmail.status, 202);
  assert.equal(outbound.length, 0);
  assert.deepEqual(await requestEmail('account_owner@example.test'), unknownEmail);
  assert.deepEqual(await requestEmail('account_owner@example.test'), unknownEmail);
  assert.equal(outbound.length, 1);
  assert.equal(outbound[0].method, 'POST');
  assert.equal(outbound[0].key, config.MAILEROO_API_KEY);
  const email = outbound[0].body;
  assert.deepEqual(email.from, { address: config.MAILEROO_SENDER, display_name: 'Chess Arena' });
  assert.deepEqual(email.to, { address: 'account_owner@example.test' });
  assert.equal(email.tracking, false);
  const emailCode = /: ([\w-]{32})\n/.exec(email.plain)?.[1];
  assert.ok(emailCode);

  const game = await arena.games.create({
    first: owner.user.id, second: opponent.user.id, colour: 'w', label: '3+2', mode: 'MATCHMAKING', rated: true,
  });
  await arena.games.join(game.id, owner.user.id);
  await arena.games.join(game.id, opponent.user.id);
  await arena.games.move(game.id, owner.user.id, { uci: 'e2e4', moveNo: 1 });
  await arena.games.action(game.id, owner.user.id, 'resign');
  const opponentRating = await Rating.findOne({ gameId: game.id, userId: opponent.user.id }).lean();
  const originalPassword = 'demo-password';
  const recovery = await request('/auth/recovery/code', {
    method: 'POST', token: owner.accessToken, body: { password: originalPassword },
  });
  assert.equal(recovery.status, 200);
  const beforeReset = event(ownerSocket, 'disconnect');
  const password = randomUUID();
  const resetPassword = (code, secret = password) => request('/auth/recovery/reset', {
    method: 'POST', body: { code, password: secret },
  });
  assert.equal((await resetPassword(emailCode)).status, 200);
  await beforeReset;
  assert.equal((await resetPassword(emailCode)).status, 400);
  assert.equal((await resetPassword(recovery.body.data.code)).status, 400);
  assert.equal((await rotate(owner.refreshToken)).status, 401);
  const relog = secret => request('/auth/login', {
    method: 'POST', body: { email: 'account_owner@example.test', password: secret },
  });
  assert.equal((await relog(originalPassword)).status, 401);
  const afterEmailReset = (await relog(password)).body.data;
  const newRecovery = await request('/auth/recovery/code', {
    method: 'POST', token: afterEmailReset.accessToken, body: { password },
  });
  const newPassword = randomUUID();
  assert.equal((await resetPassword(newRecovery.body.data.code, newPassword)).status, 200);
  assert.equal((await resetPassword(newRecovery.body.data.code, newPassword)).status, 400);
  const loggedIn = (await relog(newPassword)).body.data;
  const otherSession = (await relog(newPassword)).body.data;
  const signedOut = event(await connect(otherSession.accessToken), 'disconnect');
  assert.equal((await request('/auth/logout-all', { method: 'POST', token: loggedIn.accessToken })).status, 200);
  await signedOut;
  assert.equal((await rotate(otherSession.refreshToken)).status, 401);
  const { accessToken } = (await relog(newPassword)).body.data;
  const exported = await request('/auth/account/export', { token: accessToken });
  assert.equal(exported.status, 200);
  assert.equal(exported.body.account.email, 'account_owner@example.test');
  assert.equal(exported.body.account.passwordHash, undefined);
  assert.equal(exported.body.games.length, 1);
  assert.equal(exported.body.ratingHistory.length, 1);
  const deleteAccount = password => request('/auth/account', { method: 'DELETE', token: accessToken, body: { password } });
  assert.equal((await deleteAccount(originalPassword)).status, 403);
  assert.equal((await deleteAccount(newPassword)).status, 200);
  assert.equal((await request('/users/account_owner')).status, 404);
  assert.equal((await request('/auth/me', { token: accessToken })).status, 401);
  assert.match((await request(`/games/${game.id}/pgn`, { token: opponent.accessToken })).body, /\[White "Deleted player"\]/);
  assert.deepEqual(await Rating.findOne({ gameId: game.id, userId: opponent.user.id }).lean(), opponentRating);

  const independent = await register('independent_account');
  const limitGame = await arena.games.create({
    first: opponent.user.id, second: independent.user.id, colour: 'w', label: '3+2', mode: 'CHALLENGE', rated: false,
  });
  const activeWhite = await connect(opponent.accessToken);
  const activeBlack = await connect(independent.accessToken);
  const play = (socket, uci, moveNo) => emit(socket, 'game:move', { gameId: limitGame.id, uci, moveNo });
  assert.equal((await emit(activeWhite, 'game:join', { gameId: limitGame.id })).success, true);
  assert.equal((await emit(activeBlack, 'game:join', { gameId: limitGame.id })).success, true);
  assert.equal((await play(activeWhite, 'e2e4', 1)).success, true);
  assert.equal((await play(activeBlack, 'e7e5', 2)).success, true);

  const proxyHeaders = { 'X-Forwarded-For': '192.0.2.10' };
  async function exhaustAccount(token) {
    const headers = { ...proxyHeaders, Authorization: `Bearer ${token}` };
    for (let batch = 0; batch < 10; batch++) {
      const responses = await Promise.all(Array.from({ length: 10 }, () => fetch(base + '/auth/me', { headers })));
      const limited = responses.find(response => response.status === 429);
      await Promise.all(responses.filter(response => response !== limited).map(response => response.body.cancel()));
      if (limited) return limited;
    }
    assert.fail('Expected the account quota to reject a burst');
  }
  const limited = await exhaustAccount(opponent.accessToken);
  assert.equal((await limited.json()).error.code, 'RATE_LIMITED');
  assert.ok(Number(limited.headers.get('Retry-After')) > 0);
  assert.equal((await request('/auth/me', { token: independent.accessToken, headers: proxyHeaders })).status, 200);
  assert.equal((await health('/readyz')).status, 200);
  assert.equal((await play(activeWhite, 'g1f3', 3)).success, true);
});
