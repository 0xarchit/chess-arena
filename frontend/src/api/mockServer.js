/**
 * Temporary fixture transport (task doc: "Temporary fixtures can unblock
 * layout work while live endpoints are in development").
 *
 * Implements the PS 02 section 10 endpoints that Task 1 needs, with the same
 * request/response shapes the real backend will use. Registered users and a
 * demo user set are persisted in localStorage; seeded games are read-only.
 *
 * DELETE THIS ADAPTER (and set VITE_USE_MOCK=false) once the backend is live.
 */
const LS_USERS = 'ca.mockUsers'
const LS_SEED = 'ca.mockSeed'

function seeded() {
  const raw = localStorage.getItem(LS_SEED)
  if (raw) return JSON.parse(raw)

  const names = [
    'Riya', 'Kabir', 'Asha', 'Dev', 'Meera', 'Arjun', 'Zoya', 'Nikhil',
  ]
  const rng = mulberry32(42)
  const users = names.map((name, i) => ({
    id: `u${i + 1}`,
    username: name.toLowerCase(),
    email: `${name.toLowerCase()}@demo.com`,
    role: 'PLAYER',
    ratings: {
      bullet: 1100 + Math.floor(rng() * 500),
      blitz: 1100 + Math.floor(rng() * 500),
      rapid: 1100 + Math.floor(rng() * 500),
    },
    stats: {
      wins: 5 + Math.floor(rng() * 30),
      losses: 4 + Math.floor(rng() * 25),
      draws: 1 + Math.floor(rng() * 8),
      ai: { wins: 2, losses: 3, draws: 0 },
    },
  }))

  const games = []
  const openings = [
    'e4 e5 Nf3 Nc6 Bb5', 'd4 d5 c4 e6', 'e4 c5 Nf3 d6', 'd4 Nf6 c4 g6',
  ]
  for (let g = 0; g < 24; g++) {
    const w = users[Math.floor(rng() * users.length)]
    let b = users[Math.floor(rng() * users.length)]
    if (b.id === w.id) b = users[(users.indexOf(w) + 1) % users.length]
    const r = rng()
    const result = r < 0.45 ? '1-0' : r < 0.8 ? '0-1' : '1/2-1/2'
    const cat = ['bullet', 'blitz', 'rapid'][Math.floor(rng() * 3)]
    const date = new Date(Date.now() - g * 3.6e6 * (5 + rng() * 20))
    const plies = 20 + Math.floor(rng() * 60)
    const pgnMoves = []
    for (let p = 0; p < plies; p++) {
      const o = openings[p % openings.length].split(' ')
      pgnMoves.push(o[Math.floor(rng() * o.length)])
    }
    games.push({
      id: `g${g + 1}`,
      white: w.username,
      black: b.username,
      timeControl: cat === 'bullet' ? '1+0' : cat === 'blitz' ? '3+2' : '10+0',
      category: cat,
      rated: rng() > 0.2,
      status: 'FINISHED',
      result,
      endReason: ['CHECKMATE', 'RESIGN', 'AGREEMENT', 'TIMEOUT'][Math.floor(rng() * 4)],
      moves: plies,
      at: date.toISOString(),
      pgn: `[Event "Chess Arena"]\n[White "${w.username}"]\n[Black "${b.username}"]\n[Result "${result}"]\n[Date "${date.toISOString().slice(0, 10)}"]\n\n${pgnMoves.join(' ')} *\n`,
    })
  }

  const seed = { users, games, nextGameId: 1000 }
  localStorage.setItem(LS_SEED, JSON.stringify(seed))
  return seed
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function registered() {
  return JSON.parse(localStorage.getItem(LS_USERS) || '[]')
}

function setRegistered(list) {
  localStorage.setItem(LS_USERS, JSON.stringify(list))
}

function findUser(username) {
  return (
    registered().find((u) => u.username === username) ||
    seeded().users.find((u) => u.username === username) ||
    null
  )
}

function makeToken(user, iat) {
  // Fake signed-looking token; the real backend will issue a JWT.
  return btoa(JSON.stringify({ sub: user.id, iat }))
}

function me(token) {
  if (!token) return null
  const { sub } = JSON.parse(atob(token))
  return (
    registered().find((u) => u.id === sub) ||
    seeded().users.find((u) => u.id === sub) ||
    null
  )
}

function publicUser(u) {
  if (!u) return null
  return {
    id: u.id,
    username: u.username,
    ratings: u.ratings,
    stats: u.stats,
  }
}

function ratingHistory(username, category) {
  const seed = seeded()
  const player = findUser(username)
  if (!player) return []
  let r = player.ratings[category] - 120
  const step = 240 / 12
  return Array.from({ length: 12 }, (_, i) => {
    r += Math.round((rng0(username, i) - 0.45) * 60)
    return { at: new Date(Date.now() - (12 - i) * 86400000 * 5).toISOString(), rating: r + i * step }
  })
}

function rng0(salt, i) {
  let h = 2166136261 ^ i
  for (const c of salt + categorySalt) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h >>> 0) % 1000) / 1000
}
const categorySalt = 'x'

const WAIT = (ms) => new Promise((r) => setTimeout(r, ms))

async function mockServer(method, path, { body, token }) {
  await WAIT(250 + Math.random() * 400) // simulate latency

  const url = new URL(path, 'http://mock')
  const parts = url.pathname.split('/').filter(Boolean) // e.g. ['auth','login']
  const currentUser = me(token)

  // ---- auth ----
  if (parts[0] === 'auth' && parts[1] === 'register' && method === 'POST') {
    const { username, email, password } = body
    if (findUser(username) || seeded().users.some((u) => u.email === email)) {
      return err(409, 'USERNAME_TAKEN', 'That username or email is already registered.')
    }
    const user = {
      id: `r${Date.now()}`,
      username,
      email,
      role: 'PLAYER',
      ratings: { bullet: 1200, blitz: 1200, rapid: 1200 },
      stats: { wins: 0, losses: 0, draws: 0, ai: { wins: 0, losses: 0, draws: 0 } },
    }
    const list = registered()
    list.push({ ...user, password })
    setRegistered(list)
    return { user: publicUser(user), accessToken: makeToken(user) }
  }

  if (parts[0] === 'auth' && parts[1] === 'demo' && method === 'POST') {
    const user = seeded().users.find(u => u.username === body.account && u.role === 'PLAYER')
    if (!user) return err(404, 'DEMO_UNAVAILABLE', 'This demo account is unavailable.')
    return { user: publicUser(user), accessToken: makeToken(user) }
  }

  if (parts[0] === 'auth' && parts[1] === 'login' && method === 'POST') {
    const { username, password, role } = body
    const reg = registered().find(
      (u) => u.username === username || u.email === username,
    )
    const user = reg && reg.password === password ? reg : null
    if (!user) return err(401, 'BAD_CREDENTIALS', 'Wrong username or password.')
    if (role && role !== user.role) return err(403, 'WRONG_SIGN_IN', 'Use the player sign-in for this account.')
    return { user: publicUser(user), accessToken: makeToken(user) }
  }

  if (parts[0] === 'auth' && parts[1] === 'me' && method === 'GET') {
    if (!currentUser) return err(401, 'UNAUTHENTICATED', 'Session expired. Please sign in again.')
    return publicUser(currentUser)
  }

  // ---- leaderboard ----
  if (parts[0] === 'leaderboard' && method === 'GET') {
    const category = url.searchParams.get('category') || 'blitz'
    const page = Number(url.searchParams.get('page') || 1)
    const limit = Number(url.searchParams.get('limit') || 10)
    const all = [...registered(), ...seeded().users]
      .map(publicUser)
      .sort((a, b) => b.ratings[category] - a.ratings[category])
    const items = all.slice((page - 1) * limit, page * limit).map((u, i) => ({
      ...u,
      rank: (page - 1) * limit + i + 1,
    }))
    return {
      items,
      page,
      limit,
      total: all.length,
      totalPages: Math.max(1, Math.ceil(all.length / limit)),
    }
  }

  // ---- users / profile ----
  if (parts[0] === 'users' && parts[2] === 'games' && method === 'GET') {
    const username = parts[1]
    const category = url.searchParams.get('category')
    const user = findUser(username)
    if (!user) return err(404, 'NOT_FOUND', 'No such player.')
    const page = Number(url.searchParams.get('page') || 1)
    const all = seeded().games
      .filter((g) => g.white === username || g.black === username)
      .filter((g) => !category || g.category === category)
    return {
      items: all.slice((page - 1) * 10, page * 10),
      page,
      limit: 10,
      total: all.length,
      totalPages: Math.max(1, Math.ceil(all.length / 10)),
    }
  }

  if (parts[0] === 'users' && parts[2] === 'history' && method === 'GET') {
    const username = parts[1]
    const user = findUser(username)
    if (!user) return err(404, 'NOT_FOUND', 'No such player.')
    return {
      items: ratingHistory(username, url.searchParams.get('category') || 'blitz'),
    }
  }

  if (parts[0] === 'users' && parts[1] && method === 'GET') {
    const user = findUser(parts[1])
    if (!user) return err(404, 'NOT_FOUND', 'No such player.')
    return {
      ...publicUser(user),
      ratingHistory: ['bullet', 'blitz', 'rapid'].map((c) => ({
        category: c,
        points: ratingHistory(parts[1], c),
      })),
    }
  }

  // ---- games ----
  if (parts[0] === 'games' && parts[1] === 'live' && method === 'GET') {
    // P1 live-games list: the mock serves a couple of watchable games so the
    // lobby list has content. The real server will return active games only.
    const live = seeded().games.slice(0, 3).map((g, i) => ({
      id: `live${i + 1}`,
      white: g.white,
      black: g.black,
      whiteRating: 1350 + i * 60,
      blackRating: 1320 + i * 55,
      timeControl: g.timeControl,
      moveCount: 10 + i * 7,
      viewers: 2 + i,
    }))
    return { items: live, onlineCount: 5 + Math.floor(rng0('online', Date.now() % 97) * 40) }
  }

  // ---- challenges (P1) ----
  if (parts[0] === 'challenges' && parts.length === 1 && method === 'POST') {
    const { timeControl, rated, colour } = body
    const id = `ch${Date.now().toString(36)}`
    const challenges = JSON.parse(localStorage.getItem('ca.challenges') || '{}')
    challenges[id] = { timeControl, rated, colour, at: Date.now() }
    localStorage.setItem('ca.challenges', JSON.stringify(challenges))
    return { id, token: id, expiresInSeconds: 900 }
  }

  if (parts[0] === 'challenges' && parts[2] === 'accept' && method === 'POST') {
    const challenges = JSON.parse(localStorage.getItem('ca.challenges') || '{}')
    const ch = challenges[parts[1]]
    // invitations expire after 15 minutes in the mock
    if (!ch || Date.now() - ch.at > 15 * 60 * 1000) {
      return err(410, 'CHALLENGE_EXPIRED', 'This invitation link has expired.')
    }
    if (!currentUser) return err(401, 'UNAUTHENTICATED', 'Sign in to accept a challenge.')
    delete challenges[parts[1]]
    localStorage.setItem('ca.challenges', JSON.stringify(challenges))
    const opponents = seeded().users.filter((u) => u.id !== currentUser.id)
    const opp = opponents[Math.floor(rng0(parts[1], 3) * opponents.length)]
    const seed = seeded()
    const gameId = `g${seed.nextGameId++}`
    localStorage.setItem(LS_SEED, JSON.stringify(seed))
    return {
      gameId,
      timeControl: ch.timeControl,
      rated: ch.rated,
      colour: ch.colour === 'random' ? (rng0(parts[1], 7) > 0.5 ? 'w' : 'b') : ch.colour,
      opponent: { username: opp.username, rating: opp.ratings.blitz },
    }
  }

  if (
    parts[0] === 'games' &&
    parts.length === 3 &&
    parts[2] === 'pgn' &&
    method === 'GET'
  ) {
    const game = seeded().games.find((g) => g.id === parts[1])
    if (!game) return err(404, 'NOT_FOUND', 'No such game.')
    return { pgn: game.pgn, filename: `game-${game.id}.pgn` }
  }

  if (parts[0] === 'games' && parts[1] === 'match' && method === 'POST') {
    // Simulated queue confirm (real flow: Socket.IO queue:join / match:found).
    const { timeControl } = body
    const opponents = seeded().users.filter((u) => u.id !== (currentUser && currentUser.id))
    const opp = opponents[Math.floor(Math.random() * opponents.length)]
    const seed = seeded()
    const game = {
      id: `g${seed.nextGameId++}`,
      timeControl,
      white: Math.random() > 0.5 ? currentUser.username : opp.username,
      black: Math.random() > 0.5 ? currentUser.username : opp.username,
      status: 'WAITING',
    }
    localStorage.setItem(LS_SEED, JSON.stringify(seed))
    return { gameId: game.id, colour: game.white === currentUser.username ? 'w' : 'b', opponent: { username: opp.username, rating: opp.ratings.blitz } }
  }

  return err(404, 'NOT_FOUND', `No mock for ${method} ${path}`)
}

function err(status, code, message) {
  const e = new Error(message)
  e.status = status
  e.code = code
  throw e
}

export default mockServer
