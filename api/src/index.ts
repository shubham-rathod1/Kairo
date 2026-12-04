import { buildApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/client.js';
import { startHousekeeping } from './services/housekeeping.js';

const app = await buildApp();
await app.listen({ port: config.PORT, host: '0.0.0.0' });
startHousekeeping(app.log);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  });
}
