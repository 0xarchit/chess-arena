import { Router } from 'express';
import { z } from 'zod';
import { usernameInput } from './auth.js';
import { Friendship, User } from './db.js';
import { conflict } from './games.js';
import { notFound, objectId, ok, pageInput, paginate } from './http.js';

const requestInput = z.object({ username: usernameInput });
const listInput = pageInput.extend({
  status: z.enum(['ACCEPTED', 'INCOMING', 'OUTGOING']).default('ACCEPTED'),
});

const membership = userId => ({ $or: [{ first: userId }, { second: userId }] });

function friendView(friendship, userId, player) {
  return {
    id: friendship.id ?? String(friendship._id),
    player: { id: friendship.first === userId ? friendship.second : friendship.first, username: player?.username },
    status: friendship.status,
    direction: friendship.requestedBy === userId ? 'OUTGOING' : 'INCOMING',
    updatedAt: friendship.updatedAt,
  };
}

export function friendRoutes(auth, notifyUser) {
  const routes = Router();
  function notifyMembers(friendship, status) {
    for (const userId of [friendship.first, friendship.second]) {
      notifyUser(userId, 'friends:changed', { id: friendship.id, status });
    }
  }
  routes.use(auth.player);
  routes.post('/requests', async (req, res) => {
    const userId = req.auth.user.id;
    const { username } = requestInput.parse(req.body);
    const target = await User.findOne({ usernameKey: username.toLowerCase(), role: 'PLAYER', isBanned: false })
      .select('username');
    if (!target) throw notFound('Player not found.');
    if (target.id === userId) throw conflict('Choose another player.');
    const [first, second] = [userId, target.id].sort();
    const pair = { first, second };
    let friendship;
    try {
      const result = await Friendship.findOneAndUpdate(pair, {
        $setOnInsert: { requestedBy: userId, status: 'PENDING', createdAt: new Date(), updatedAt: new Date() },
      }, { upsert: true, returnDocument: 'after', timestamps: false, includeResultMetadata: true });
      friendship = result.value;
      if (!result.lastErrorObject.updatedExisting) notifyMembers(friendship, 'PENDING');
    } catch (error) {
      if (error.code !== 11000) throw error;
      friendship = await Friendship.findOne(pair);
      if (!friendship) throw conflict('The friendship changed. Try again.');
    }
    ok(res, friendView(friendship, userId, target));
  });

  routes.get('/', async (req, res) => {
    const userId = req.auth.user.id;
    const query = listInput.parse(req.query);
    const filter = { ...membership(userId), status: query.status === 'ACCEPTED' ? 'ACCEPTED' : 'PENDING' };
    if (query.status === 'INCOMING') filter.requestedBy = { $ne: userId };
    if (query.status === 'OUTGOING') filter.requestedBy = userId;
    const direction = query.sort === 'createdAt' ? 1 : -1;
    const page = await paginate(Friendship, filter, query, { createdAt: direction, _id: direction });
    const otherIds = page.items.map(friendship => friendship.first === userId ? friendship.second : friendship.first);
    const players = await User.find({ _id: { $in: otherIds } }).select('username').lean();
    const byId = new Map(players.map(player => [String(player._id), player]));
    ok(res, { ...page, items: page.items.map((friendship, index) => friendView(friendship, userId, byId.get(otherIds[index]))) });
  });

  routes.patch('/requests/:id/accept', async (req, res) => {
    const userId = req.auth.user.id;
    const id = objectId.parse(req.params.id);
    const recipient = { _id: id, ...membership(userId), requestedBy: { $ne: userId } };
    const accepted = await Friendship.findOneAndUpdate(
      { ...recipient, status: 'PENDING' }, { $set: { status: 'ACCEPTED' } }, { returnDocument: 'after' },
    );
    const friendship = accepted ?? await Friendship.findOne({ ...recipient, status: 'ACCEPTED' });
    if (!friendship) throw notFound('Friend request not found.');
    if (accepted) notifyMembers(accepted, 'ACCEPTED');
    const requester = await User.findById(friendship.requestedBy).select('username');
    ok(res, friendView(friendship, userId, requester));
  });

  routes.delete('/:id', async (req, res) => {
    const id = objectId.parse(req.params.id);
    const removed = await Friendship.findOneAndDelete({
      _id: id,
      ...membership(req.auth.user.id),
      status: 'ACCEPTED',
    });
    if (!removed) throw notFound('Friendship not found.');
    notifyMembers(removed, 'REMOVED');
    ok(res, { id });
  });
  return routes;
}
