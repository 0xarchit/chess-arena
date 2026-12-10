const sampleId = '000000000000000000000021'
const sampleWhite = { id: 'sample-white', username: 'sample_riya', role: 'PLAYER' }
const sampleBlack = { id: 'sample-black', username: 'sample_kabir', role: 'PLAYER', flagged: true }

export const demoEvidence = {
  id: sampleId, white: sampleWhite, black: sampleBlack, status: 'FINISHED',
  timeControl: { label: '3+2' }, moves: [{ san: 'e4' }, { san: 'e5' }, { san: 'Nf3' }], result: '1-0',
}

const sampleReports = [{
  _id: '000000000000000000000022', gameId: sampleId, reportedId: sampleBlack.id,
  reporterName: sampleWhite.username, reportedName: sampleBlack.username,
  reason: 'Review the moves before the resignation.', status: 'OPEN', createdAt: '2026-01-12T14:00:00Z',
}, {
  _id: '000000000000000000000023', gameId: sampleId, reportedId: sampleWhite.id,
  reporterName: sampleBlack.username, reportedName: sampleWhite.username,
  reason: 'The opponent played the opening very quickly.', status: 'DISMISSED',
  decisionReason: 'The moves follow a common opening.', reviewerName: 'Sample moderator',
  createdAt: '2026-01-12T14:10:00Z', reviewedAt: '2026-01-12T15:00:00Z',
}]
const sampleUsers = [sampleWhite, sampleBlack, {
  id: 'sample-banned', username: 'sample_veer', role: 'PLAYER', isBanned: true,
}]
const paged = (items, page) => ({ items: items.slice((page - 1) * 10, page * 10), total: items.length, totalPages: Math.ceil(items.length / 10) })

export const demoModeration = {
  stats: async () => ({ onlineUsers: 0, liveGames: 0, gamesToday: 1, users: sampleUsers.length, openReports: 1 }),
  reports: async (page, status) => paged(sampleReports.filter(item => !status || item.status === status), page),
  users: async (page, search, state) => paged(sampleUsers
    .filter(user => user.username.includes(search.toLowerCase()) &&
      (!state || (state === 'flagged' ? user.flagged : user.isBanned)))
    .map(user => ({ ...user, _id: user.id })), page),
}
