import mongoose from 'mongoose';
import { Login, User } from './db.js';

export const demoAdminIdentity = { usernameKey: 'arena_admin', email: 'arena_admin@example.test' };

export async function migrateDemoAdmin() {
  return mongoose.connection.transaction(async session => {
    const existing = await User.findOneAndUpdate(
      { ...demoAdminIdentity, role: 'ADMIN' }, { role: 'DEMO_ADMIN' }, { session },
    );
    if (!existing) return;
    await Login.deleteMany({ userId: existing.id }, { session });
  });
}
