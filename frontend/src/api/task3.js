import { get, post, request } from './client.js'

const game = (id) => `/games/${encodeURIComponent(id)}`
const aiGame = (id) => `/games/ai/${encodeURIComponent(id)}`

export const aiApi = {
  create: (options) => post('/games/ai', options),
  snapshot: (id) => get(game(id), { auth: false }),
  move: (id, move) => post(`${aiGame(id)}/moves`, move),
  resign: (id) => post(`${aiGame(id)}/resign`),
}

export const reviewApi = {
  snapshot: aiApi.snapshot,
  analysis: (id) => get(`${game(id)}/analysis`),
  startAnalysis: (id) => post(`${game(id)}/analysis`),
  explain: (gameId, ply) => post('/coach/explain', { gameId, ply }),
}

const query = (values) => new URLSearchParams(values).toString()
const patch = (path, body) => request('PATCH', path, { body })

export const adminApi = {
  stats: () => get('/admin/stats'),
  users: (page, search) => get(`/admin/users?${query({ page, limit: 10, search })}`),
  reports: (page, status) => get(`/admin/reports?${query({ page, limit: 10, ...(status && { status }) })}`),
  updateUser: (id, changes) => patch(`/admin/users/${encodeURIComponent(id)}`, changes),
  reviewReport: (id, status) => patch(`/admin/reports/${encodeURIComponent(id)}`, { status }),
  voidGame: (id) => patch(`/admin${game(id)}/void`),
}
