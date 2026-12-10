import mongoose from 'mongoose';
import { Login, User } from './db.js';

export const demoAdminIdentity = { usernameKey: 'arena_admin', email: 'arena_admin@example.test' };
export const demoPlayers = [
  ['arena_riya', 1200], ['arena_kabir', 1260], ['arena_asha', 1030],
  ['arena_dev', 1520], ['arena_isha', 1720], ['arena_veer', 1340],
];
export const demoAccounts = new Map([
  ...demoPlayers.map(([usernameKey]) => [usernameKey, { usernameKey, email: `${usernameKey}@example.test`, role: 'PLAYER' }]),
  [demoAdminIdentity.usernameKey, { ...demoAdminIdentity, role: 'DEMO_ADMIN' }],
]);

export function reservedDemoIdentity(usernameKey, email) {
  return demoAccounts.has(usernameKey) || [...demoAccounts.values()].some(account => account.email === email);
}

export function validDemoPassword(value) {
  if (typeof value !== 'string') return false;
  const length = Buffer.byteLength(value);
  return length >= 8 && length <= 72;
}

export async function migrateDemoAdmin() {
  return mongoose.connection.transaction(async session => {
    const existing = await User.findOneAndUpdate(
      { ...demoAdminIdentity, role: 'ADMIN' }, { role: 'DEMO_ADMIN' }, { session },
    );
    if (!existing) return;
    await Login.deleteMany({ userId: existing.id }, { session });
  });
}
