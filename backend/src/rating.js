import { Rating, User } from './db.js';
import { DRAW, eloDelta, playerAt, win } from './chess.js';

export function outcomeFor(result, side) {
  if (result === DRAW) return 'draws';
  return result === win(side) ? 'wins' : 'losses';
}

export async function recordResult(game, session, k) {
  const category = game.timeControl.category;
  const ids = [game.white, game.black].filter(id => id !== 'AI');
  const users = await User.find({ _id: { $in: ids } }).session(session);
  const byId = new Map(users.map(user => [user.id, user]));
  if (game.rated) {
    const w = byId.get(game.white).ratings[category];
    const b = byId.get(game.black).ratings[category];
    const delta = eloDelta(w, b, game.result, k);
    game.ratingBefore = { w, b };
    game.ratingDelta = { w: delta, b: -delta };
  }

  for (const side of ['w', 'b']) {
    const user = byId.get(playerAt(game, side));
    if (!user) continue;
    const changes = {};
    if (game.rated || game.mode === 'AI') {
      const statsKey = game.mode === 'AI' ? 'vsAI' : category;
      changes[`stats.${statsKey}.${outcomeFor(game.result, side)}`] = 1;
    }
    if (game.rated) {
      const delta = game.ratingDelta[side];
      changes[`ratings.${category}`] = delta;
      await Rating.create([{
        userId: user.id, category, rating: user.ratings[category] + delta, delta,
        gameId: game.id, at: game.endedAt,
      }], { session });
    }
    if (Object.keys(changes).length) await User.updateOne({ _id: user.id }, { $inc: changes }, { session });
  }
}

export async function revertResult(game, session) {
  const category = game.timeControl.category;
  for (const side of ['w', 'b']) {
    const userId = playerAt(game, side);
    if (userId === 'AI') continue;
    const changes = {};
    if (game.rated || game.mode === 'AI') {
      const statsKey = game.mode === 'AI' ? 'vsAI' : category;
      changes[`stats.${statsKey}.${outcomeFor(game.result, side)}`] = -1;
    }
    if (game.rated) {
      const entry = await Rating.findOne({ gameId: game.id, userId }).session(session);
      if (!entry) throw new Error('Rated game has no rating-history entry.');
      changes[`ratings.${category}`] = -entry.delta;
      await Rating.updateMany({
        userId, category, $or: [{ at: { $gt: entry.at } }, { at: entry.at, _id: { $gt: entry._id } }],
      }, { $inc: { rating: -entry.delta } }, { session });
      await entry.deleteOne({ session });
    }
    if (Object.keys(changes).length) await User.updateOne({ _id: userId }, { $inc: changes }, { session });
  }
}
