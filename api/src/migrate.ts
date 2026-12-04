import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

import { config } from './config.js';

// Its own single connection without the API's statement timeout: building an index on a big table may take a while.
const pool = new pg.Pool({ connectionString: config.DATABASE_URL, max: 1 });
await migrate(drizzle(pool), { migrationsFolder: './drizzle' });
await pool.end();
console.log('migrations applied');
