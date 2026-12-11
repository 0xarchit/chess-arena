import mongoose from 'mongoose';
import { createArena } from './app.js';
import { readConfig } from './config.js';
import { connectDb } from './db.js';
import { migrateDemoAdmin } from './demo-admin.js';
import { stopTracing } from './tracing.js';

let arena;
try {
  const config = readConfig();
  await connectDb(config.MONGO_URI);
  await migrateDemoAdmin();
  arena = createArena(config);
  const { server, close } = arena;
  await arena.start();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.PORT, resolve);
  });
  console.log(`Chess Arena API listening on port ${config.PORT}`);

  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    const limit = setTimeout(() => process.exit(1), 8000);
    limit.unref();
    try {
      await close();
      await mongoose.disconnect();
    } catch (error) {
      console.error('Arena shutdown failed:', error.name);
      process.exitCode = 1;
    } finally {
      try {
        await stopTracing();
      } catch (error) {
        console.error('Tracing shutdown failed:', error.name);
      } finally {
        clearTimeout(limit);
      }
    }
  }
  let shuttingDown = false;
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
} catch (error) {
  console.error(error);
  await arena?.close().catch(() => {});
  await mongoose.disconnect();
  await stopTracing().catch(() => {});
  process.exitCode = 1;
}
