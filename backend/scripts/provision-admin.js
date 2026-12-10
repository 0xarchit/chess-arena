import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { z } from 'zod';
import { usernameInput } from '../src/auth.js';
import { connectDb, User } from '../src/db.js';
import { demoAdminIdentity } from '../src/demo-admin.js';

try {
  const username = usernameInput.safeParse(process.env.ADMIN_USERNAME);
  const email = z.email().trim().toLowerCase().safeParse(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  if (!username.success || !email.success || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error('Set a valid ADMIN_USERNAME, ADMIN_EMAIL, and ADMIN_PASSWORD (12–72 UTF-8 bytes).');
  }
  const usernameKey = username.data.toLowerCase();
  if (usernameKey === demoAdminIdentity.usernameKey || email.data === demoAdminIdentity.email) {
    throw new Error('Choose a private identity for the full-access administrator.');
  }
  await connectDb(process.env.MONGO_URI);
  await User.create({
    username: username.data, usernameKey, email: email.data,
    role: 'ADMIN', passwordHash: await bcrypt.hash(password, 12),
  });
  console.log('Full-access administrator created.');
} catch (error) {
  console.error(error.code === 11000 ? 'That username or email already exists.' :
    error.name === 'MongoServerSelectionError' ? 'Could not connect to MongoDB.' :
      /^(Set a valid|Choose a private)/.test(error.message) ? error.message : 'Could not create the administrator.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
