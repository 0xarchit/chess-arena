import mongoose from 'mongoose';

const { Schema } = mongoose;
export const categories = ['bullet', 'blitz', 'rapid'];
const indexedId = { type: String, required: true, index: true };
const timestamps = { timestamps: true };
const record = new Schema({
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
  draws: { type: Number, default: 0 },
}, { _id: false });

const user = new Schema({
  username: { type: String, required: true },
  usernameKey: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true, select: false },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['PLAYER', 'ADMIN', 'DEMO_ADMIN', 'DELETED'], default: 'PLAYER' },
  isDemo: { type: Boolean, default: false },
  sessionVersion: { type: Number, default: 0 },
  recoveryHash: { type: String, select: false, unique: true, sparse: true },
  resetHash: { type: String, select: false, unique: true, sparse: true },
  resetExpiresAt: { type: Date, select: false },
  isBanned: { type: Boolean, default: false },
  flagged: { type: Boolean, default: false },
  ratings: Object.fromEntries(categories.map(key => [key, { type: Number, default: 1200 }])),
  stats: Object.fromEntries([...categories, 'vsAI'].map(key => [key, { type: record, default: () => ({}) }])),
}, timestamps);
for (const category of categories) user.index({ role: 1, isBanned: 1, [`ratings.${category}`]: -1, usernameKey: 1 });

const login = new Schema({
  _id: String,
  userId: indexedId,
  expiresAt: { type: Date, required: true, expires: 0 },
  accessId: String,
  sessionVersion: Number,
  refreshHash: { type: String, unique: true, sparse: true, select: false },
});
const move = new Schema({
  san: String, uci: String, fen: String, by: String, timeLeftMs: Number, at: Date,
}, { _id: false });
const game = new Schema({
  white: indexedId, black: indexedId,
  timeControl: { label: String, baseMs: Number, incMs: Number, category: String },
  rated: { type: Boolean, required: true },
  mode: { type: String, enum: ['MATCHMAKING', 'CHALLENGE', 'AI'], required: true },
  status: { type: String, enum: ['WAITING', 'ACTIVE', 'FINISHED', 'ABORTED', 'VOIDED'], required: true },
  aiLevel: Number,
  moves: { type: [move], default: [] },
  initialFen: String, fen: String, turn: String,
  clocks: { wMs: Number, bMs: Number, lastMoveAt: Date },
  deadlineAt: Date,
  joined: { type: [String], default: [] },
  disconnectedAt: { w: Date, b: Date },
  drawOffer: String,
  takebackOffer: { type: new Schema({ id: String, colour: String }, { _id: false }), default: undefined },
  takebacks: [{ _id: false, move, requestedBy: String, at: Date }],
  rematch: { type: [String], default: [] },
  rematchGameId: String,
  spectatorConsent: {
    w: { type: Boolean, default: false },
    b: { type: Boolean, default: false },
    revision: { type: Number, default: 0 },
  },
  chatDisabled: { type: Boolean, default: false },
  chatMutedBy: {
    w: { type: Boolean, default: false },
    b: { type: Boolean, default: false },
  },
  result: String, endReason: String, endedAt: Date,
  ratingBefore: { w: Number, b: Number },
  ratingDelta: { w: Number, b: Number },
}, { ...timestamps, optimisticConcurrency: true });
game.index({ status: 1, deadlineAt: 1 });
game.index({ status: 1, deadlineAt: 1, createdAt: -1 }, {
  partialFilterExpression: { 'spectatorConsent.w': true, 'spectatorConsent.b': true },
});
game.index({ white: 1, createdAt: -1 });
game.index({ black: 1, createdAt: -1 });

const rating = new Schema({
  userId: indexedId, category: String, rating: Number, delta: Number, gameId: String, at: Date,
});
rating.index({ userId: 1, category: 1, at: 1, _id: 1 });
rating.index({ gameId: 1, userId: 1 }, { unique: true });
const challenge = new Schema({
  from: indexedId, to: String, token: { type: String, unique: true },
  timeControl: String, rated: Boolean, colour: String,
  expiresAt: { type: Date, expires: 0 }, gameId: String,
  closedReason: { type: String, enum: ['CANCELLED', 'DECLINED'] },
}, timestamps);
challenge.index({ to: 1, createdAt: -1 });
const friendship = new Schema({
  first: indexedId, second: indexedId, requestedBy: String,
  status: { type: String, enum: ['PENDING', 'ACCEPTED'], default: 'PENDING' },
}, timestamps);
friendship.index({ first: 1, second: 1 }, { unique: true });
const report = new Schema({
  reporterId: String, reportedId: String, gameId: String, reason: String,
  status: { type: String, enum: ['OPEN', 'DISMISSED', 'UPHELD'], default: 'OPEN', index: true },
  reviewedBy: String, reviewedAt: Date, decisionReason: String,
}, timestamps);
report.index({ reporterId: 1, reportedId: 1, gameId: 1 }, { unique: true });
const moderationAudit = new Schema({
  actorId: String, targetType: String, targetId: String, action: String, reason: String, at: Date,
});
moderationAudit.index({ targetType: 1, targetId: 1, at: -1 });
const chat = new Schema({
  gameId: String, userId: String, username: String, text: String, at: Date,
});
chat.index({ gameId: 1, _id: 1 });
const analysis = new Schema({
  gameId: { type: String, unique: true, required: true },
  depth: Number,
  evals: [{ _id: false, ply: Number, cp: Number, mate: Number, bestUci: String, pv: [String] }],
  classifications: [{ _id: false, ply: Number, label: String, loss: Number, accuracy: Number }],
  accuracy: { w: Number, b: Number },
}, timestamps);
const reviewJob = new Schema({
  _id: String,
  gameId: { type: String, required: true },
  engine: { type: String, required: true },
  depth: { type: Number, required: true },
  status: { type: String, enum: ['QUEUED', 'RUNNING', 'FAILED'], required: true },
  progress: { type: Number, default: 0 },
  attempts: { type: Number, default: 0 },
  dueAt: { type: Date, required: true },
  lease: String,
  expiresAt: { type: Date, expires: 0 },
}, timestamps);
reviewJob.index({ status: 1, dueAt: 1 });
reviewJob.index({ gameId: 1, status: 1 });

export const User = mongoose.model('User', user);
export const Login = mongoose.model('Login', login);
export const Game = mongoose.model('Game', game);
export const Rating = mongoose.model('RatingHistory', rating);
export const Challenge = mongoose.model('Challenge', challenge);
export const Friendship = mongoose.model('Friendship', friendship);
export const Report = mongoose.model('Report', report);
export const ModerationAudit = mongoose.model('ModerationAudit', moderationAudit);
export const Chat = mongoose.model('Chat', chat);
export const Analysis = mongoose.model('Analysis', analysis);
export const ReviewJob = mongoose.model('ReviewJob', reviewJob);

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const { setName, msg } = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!setName && msg !== 'isdbgrid') throw new Error('MongoDB must run as a replica set or sharded cluster.');
}
