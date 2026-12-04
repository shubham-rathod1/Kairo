import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { config } from '../config.js';
import * as schema from './schema.js';

/**
 * The API's connection pool. Idle connections are closed after 30 s, a request waits at most 5 s for a
 * free connection (then fails fast instead of piling up), and one query can run at most
 * PG_STATEMENT_TIMEOUT_MS.
 */
export const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: config.PG_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  ...(config.PG_STATEMENT_TIMEOUT_MS > 0 ? { statement_timeout: config.PG_STATEMENT_TIMEOUT_MS } : {}),
});

// An idle connection dropped by Postgres (restart, network blip) must not crash the process.
pool.on('error', (err) => console.error('postgres pool error', err.message));

export const db = drizzle(pool, { schema });
