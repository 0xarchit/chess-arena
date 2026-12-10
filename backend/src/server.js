import mongoose from 'mongoose';
import { createArena } from './app.js';
import { readConfig } from './config.js';
import { connectDb } from './db.js';
import { migrateDemoAdmin } from './demo-admin.js';

try {
  const config = readConfig();
  await connectDb(config.MONGO_URI);
  await migrateDemoAdmin();
  const { server, close } = createArena(config);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.PORT, resolve);
  });
  console.log(`Chess Arena API listening on port ${config.PORT}`);

  async function shutdown() {
    await close();
    await mongoose.disconnect();
  }
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
} catch (error) {
  console.error(error);
  await mongoose.disconnect();
  process.exitCode = 1;
}
