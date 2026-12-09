/** Typed wrappers around the endpoints Task 1 consumes (PS 02 section 10). */
import { get, post } from './client.js'

export const authApi = {
  register: (username, email, password) =>
    post('/auth/register', { username, email, password }, { auth: false }),
  login: (username, password) =>
    post('/auth/login', { username, password }, { auth: false }),
  me: () => get('/auth/me'),
}

export const usersApi = {
  profile: (username) => get(`/users/${username}`),
  games: (username, { page = 1, category } = {}) =>
    get(`/users/${username}/games?page=${page}${category ? `&category=${category}` : ''}`),
  history: (username, { page = 1, category } = {}) =>
    get(`/users/${username}/history?page=${page}${category ? `&category=${category}` : ''}`),
}

export const gamesApi = {
  pgn: (gameId) => get(`/games/${gameId}/pgn`),
  live: () => get('/games/live'),
  /** Simulated queue-confirm while the Socket.IO layer is pending. */
  match: (timeControl) => post('/games/match', { timeControl }),
}

export const challengesApi = {
  create: ({ timeControl, rated, colour }) =>
    post('/challenges', { timeControl, rated, colour }),
  accept: (token) => post(`/challenges/${token}/accept`, {}),
}

export const leaderboardApi = {
  list: (category, page = 1, limit = 10) =>
    get(`/leaderboard?category=${category}&page=${page}&limit=${limit}`),
}
