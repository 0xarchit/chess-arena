// Node smoke test for the mock transport (not shipped to the app).
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
}

const mock = (await import('../src/api/mockServer.js')).default

async function t(method, path, body, auth = false) {
  try {
    const r = await mock(method, path, { body, auth })
    console.log(`PASS ${method} ${path}`)
    return r
  } catch (e) {
    console.log(`FAIL ${method} ${path}: ${e.code} ${e.message}`)
    process.exitCode = 1
  }
}

// seed fresh
store.clear()

// login demo user
const login = await t('POST', '/auth/login', { username: 'riya', password: 'Demo@1234' })
const setToken = (tk) => localStorage.setItem('ca.accessToken', tk)
setToken(login.accessToken)

await t('GET', '/auth/me', null, true)
await t('GET', '/users/riya', null, false)
await t('GET', '/users/riya/games?page=1', null, false)
await t('GET', '/leaderboard?category=blitz&page=1&limit=10', null, false)

const games = await t('GET', '/users/riya/games?page=1', null, false)
const firstGame = games.items[0]
await t('GET', `/games/${firstGame.id}/pgn`, null, false)

const match = await t('POST', '/games/match', { timeControl: '3+2' }, true)
console.log('  match:', JSON.stringify(match))

// register new user
await t('POST', '/auth/register', {
  username: 'testuser', email: 'test@example.com', password: 'Test@1234',
})
const login2 = await t('POST', '/auth/login', { username: 'testuser', password: 'Test@1234' })
setToken(login2.accessToken)
await t('GET', '/auth/me', null, true)
await t('GET', '/users/testuser', null, false)

// wrong password must fail
try {
  await mock('POST', '/auth/login', { body: { username: 'testuser', password: 'wrong' } })
  console.log('FAIL bad login accepted'); process.exitCode = 1
} catch (e) {
  console.log(`PASS bad login rejected (${e.code})`)
}

// unknown user 404
try {
  await mock('GET', '/users/nobody', {})
  console.log('FAIL unknown user resolved'); process.exitCode = 1
} catch (e) {
  console.log(`PASS unknown user 404 (${e.code})`)
}
