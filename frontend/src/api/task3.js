import { get, post, request } from './client.js'

const game = (id) => `/games/${encodeURIComponent(id)}`
const aiGame = (id) => `/games/ai/${encodeURIComponent(id)}`

export const aiApi = {
  create: (options) => post('/games/ai', options),
  snapshot: (id, opts) => get(game(id), { ...opts, auth: false }),
  move: (id, move) => post(`${aiGame(id)}/moves`, move),
  resign: (id) => post(`${aiGame(id)}/resign`),
}

export const reviewApi = {
  snapshot: aiApi.snapshot,
  analysis: (id, signal) => get(`${game(id)}/analysis`, { signal }),
  startAnalysis: (id, signal) => post(`${game(id)}/analysis`, undefined, { signal }),
  explain: (gameId, ply) => post('/coach/explain', { gameId, ply }),
  summary: (id, opts) => get(`${game(id)}/summary`, opts),
}

export const puzzlesApi = {
  list: (opts) => get('/puzzles', opts),
  attempt: (id, ply, uci, opts) => post(`/puzzles/${encodeURIComponent(id)}/${ply}/attempt`, { uci }, opts),
}

const query = (values) => new URLSearchParams(values).toString()
const patch = (path, body) => request('PATCH', path, { body })

export const adminApi = {
  stats: (opts) => get('/admin/stats', opts),
  users: (page, search, state, opts) => get(`/admin/users?${query({ page, limit: 10, search, ...(state && { state }) })}`, opts),
  reports: (page, status, opts) => get(`/admin/reports?${query({ page, limit: 10, ...(status && { status }) })}`, opts),
  updateUser: (id, changes) => patch(`/admin/users/${encodeURIComponent(id)}`, changes),
  reviewReport: (id, status, reason) => patch(`/admin/reports/${encodeURIComponent(id)}`, { status, reason }),
  voidGame: (id, reason) => patch(`/admin${game(id)}/void`, { reason }),
}
