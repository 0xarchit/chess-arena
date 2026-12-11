/** Typed wrappers around the endpoints Task 1 consumes (PS 02 section 10). */
import { get, post, request, USE_MOCK } from './client.js'

const categories = ['bullet', 'blitz', 'rapid']
const outcomes = ['wins', 'losses', 'draws']
const profileRecord = (stats) => {
  if (!stats || Object.hasOwn(stats, 'wins')) return stats
  return {
    ...Object.fromEntries(outcomes.map(key => [key, categories.reduce((sum, category) => sum + (stats[category]?.[key] ?? 0), 0)])),
    ai: stats.vsAI ?? { wins: 0, losses: 0, draws: 0 },
  }
}
function displayGame(game) {
  if (typeof game.white === 'string') return game
  return {
    ...game, white: game.white.username, black: game.black.username,
    whiteRating: game.white.rating, blackRating: game.black.rating,
    timeControl: game.timeControl?.label, endReason: game.reason,
    result: game.result === '½-½' ? '1/2-1/2' : game.result,
  }
}

export const authApi = {
  register: (username, email, password) =>
    post('/auth/register', { username, email, password }, { auth: false }),
  login: (email, password, role) =>
    post('/auth/login', USE_MOCK ? { username: email, password, role } : { email, password, role }, { auth: false }),
  demo: (account) => post('/auth/demo', { account }, { auth: false }),
  me: (signal) => get('/auth/me', { signal }),
  logoutAll: () => post('/auth/logout-all'),
  recoveryCode: (password) => post('/auth/recovery/code', { password }),
  recoveryOptions: (signal) => get('/auth/recovery/options', { auth: false, signal }),
  recoveryEmail: (email) => post('/auth/recovery/email', { email }, { auth: false }),
  resetPassword: (code, password) => post('/auth/recovery/reset', { code, password }, { auth: false }),
  exportAccount: () => get('/auth/account/export', { responseType: 'text' }),
  deleteAccount: (password) => request('DELETE', '/auth/account', { body: { password } }),
}

export const usersApi = {
  profile: async (username, { signal } = {}) => {
    const profile = await get(`/users/${encodeURIComponent(username)}`, { signal })
    const ratingHistory = Array.isArray(profile.ratingHistory) ? profile.ratingHistory : categories.map(category => ({
      category, points: profile.ratingHistory?.[category] ?? [],
    }))
    return { ...profile, stats: profileRecord(profile.stats), ratingHistory }
  },
  games: async (username, { page = 1, category, signal } = {}) => {
    const data = await get(`/users/${encodeURIComponent(username)}/games?page=${page}${category ? `&category=${category}` : ''}`, { signal })
    return { ...data, items: data.items.map(displayGame), totalPages: Math.max(1, data.totalPages) }
  },
  history: (username, { page = 1, category } = {}) =>
    get(`/users/${username}/history?page=${page}${category ? `&category=${category}` : ''}`),
}

async function livePage(page, signal) {
  const path = page === 1 ? '/games/live' : `/games/live?page=${page}`
  const data = await get(path, { auth: false, signal })
  return { ...data, items: data.items.map(displayGame) }
}

export const gamesApi = {
  active: (page, opts) => get(`/games/active?page=${page}&limit=6`, opts),
  pgn: async (gameId) => {
    const result = await get(`/games/${encodeURIComponent(gameId)}/pgn`, { responseType: 'text' })
    return typeof result === 'string' ? { pgn: result, filename: `${gameId}.pgn` } : result
  },
  visibility: (id, allowed) => request('PATCH', `/games/${encodeURIComponent(id)}/visibility`, { body: { allowed } }),
  livePage,
  live: async (signal) => {
    const [data, platform] = await Promise.all([
      livePage(1, signal),
      USE_MOCK ? null : get('/platform', { auth: false, signal }).catch(() => null),
    ])
    return { ...data, onlineCount: platform?.onlinePlayers ?? data.onlineCount }
  },
  /** Simulated queue-confirm while the Socket.IO layer is pending. */
  match: (timeControl) => post('/games/match', { timeControl }),
}

export const challengesApi = {
  create: ({ timeControl, rated, colour, to }) =>
    post('/challenges', { timeControl, rated, colour, to }),
  list: (direction, page, opts) => get(`/challenges?direction=${direction}&page=${page}&limit=8`, opts),
  inspect: (token, opts) => get(`/challenges/${encodeURIComponent(token)}`, opts),
  accept: (token) => post(`/challenges/${encodeURIComponent(token)}/accept`, {}),
  close: (token, decision) => post(`/challenges/${encodeURIComponent(token)}/${decision}`, {}),
}

export const friendsApi = {
  list: (status, page, opts) => get(`/friends?status=${status}&page=${page}&limit=8`, opts),
  send: (username) => post('/friends/requests', { username }),
  accept: (id) => request('PATCH', `/friends/requests/${encodeURIComponent(id)}/accept`),
  remove: (id) => request('DELETE', `/friends/${encodeURIComponent(id)}`),
}

export const leaderboardApi = {
  list: (category, page = 1, limit = 10, { signal } = {}) =>
    get(`/leaderboard?category=${category}&page=${page}&limit=${limit}`, { auth: false, signal }),
}
