import { and, count, eq, gte, sql } from 'drizzle-orm';

import { config } from '../config.js';
import { db } from '../db/client.js';
import { aiUsage } from '../db/schema.js';

export type AiJob = 'plan' | 'journal' | 'coach' | 'refresh' | 'money' | 'report' | 'food';

export type TokenUsage = {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
};

/** Cost of one call in micro-dollars: cache reads bill at 0.1x input, cache writes at 1.25x. */
export function costMicros(u: TokenUsage, priceIn = config.AI_PRICE_IN_PER_M, priceOut = config.AI_PRICE_OUT_PER_M): number {
  const read = u.cache_read_input_tokens ?? 0;
  const write = u.cache_creation_input_tokens ?? 0;
  // Per million tokens -> micro-dollars per token is exactly the $/M price.
  return Math.round(u.input_tokens * priceIn + read * priceIn * 0.1 + write * priceIn * 1.25 + u.output_tokens * priceOut);
}

let spendCache: { at: number; month: string; micros: number } | null = null;
const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);

type UsageRow = { userId?: string; job: AiJob; model: string; usage?: TokenUsage; outcome: string; price?: { in: number; out: number } };

/** Scripts (the AI eval) listen here to count tokens and cost without a database. */
export const usageTap: { fn?: (row: UsageRow & { costMicros: number }) => void } = {};

export async function recordUsage(row: UsageRow) {
  const u = row.usage ?? { input_tokens: 0, output_tokens: 0 };
  const micros = row.price ? costMicros(u, row.price.in, row.price.out) : costMicros(u);
  usageTap.fn?.({ ...row, costMicros: micros });
  await db.insert(aiUsage).values({
    userId: row.userId ?? null,
    job: row.job,
    model: row.model,
    inputTokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0),
    cachedTokens: u.cache_read_input_tokens ?? 0,
    outputTokens: u.output_tokens,
    costMicros: micros,
    outcome: row.outcome.slice(0, 80),
  });
  if (spendCache && spendCache.month === monthKey()) spendCache.micros += micros;
}

/** Model spend so far this calendar month (UTC), in dollars. Cached for a minute. */
export async function monthSpendUsd(): Promise<number> {
  const month = monthKey();
  if (!spendCache || spendCache.month !== month || Date.now() - spendCache.at > 60_000) {
    const start = new Date(`${month}-01T00:00:00Z`);
    const [row] = await db
      .select({ micros: sql<string>`coalesce(sum(${aiUsage.costMicros}), 0)` })
      .from(aiUsage)
      .where(gte(aiUsage.createdAt, start));
    spendCache = { at: Date.now(), month, micros: Number(row?.micros ?? 0) };
  }
  return spendCache.micros / 1_000_000;
}

/** Test hook: forget the cached monthly spend. */
export function resetSpendCache() {
  spendCache = null;
}

/** How many model calls this user made for this job since `since`. */
export async function callsSince(userId: string, job: AiJob, since: Date): Promise<{ used: number; oldest: Date | null }> {
  const [row] = await db
    .select({ used: count(), oldest: sql<Date | null>`min(${aiUsage.createdAt})` })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.job, job), gte(aiUsage.createdAt, since)));
  const oldest = row?.oldest ? new Date(row.oldest) : null;
  return { used: Number(row?.used ?? 0), oldest };
}
