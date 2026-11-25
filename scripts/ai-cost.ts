/**
 * Model spend from the usage ledger: this month by job, and the users who cost the most.
 *   pnpm ai-cost
 */
import { desc, gte, sql } from 'drizzle-orm';

import { config } from '../src/config.js';
import { db, pool } from '../src/db/client.js';
import { aiUsage } from '../src/db/schema.js';

const start = new Date(`${new Date().toISOString().slice(0, 7)}-01T00:00:00Z`);
const usd = sql<string>`round(sum(${aiUsage.costMicros}) / 1000000.0, 4)`;

const byJob = await db
  .select({
    job: aiUsage.job,
    calls: sql<number>`count(*)`,
    fallbacks: sql<number>`count(*) filter (where ${aiUsage.outcome} <> 'ok')`,
    usd,
  })
  .from(aiUsage)
  .where(gte(aiUsage.createdAt, start))
  .groupBy(aiUsage.job);
const topUsers = await db
  .select({ user: aiUsage.userId, calls: sql<number>`count(*)`, usd })
  .from(aiUsage)
  .where(gte(aiUsage.createdAt, start))
  .groupBy(aiUsage.userId)
  .orderBy(desc(usd))
  .limit(10);

console.log(`Since ${start.toISOString().slice(0, 10)} (budget $${config.AI_MONTHLY_BUDGET_USD})`);
console.table(byJob);
console.table(topUsers);
await pool.end();
