import { randomUUID } from 'node:crypto';

import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';
import { db, pool } from '../src/db/client.js';
import { aiUsage, journalEntries, passwordResets, plans, profiles, records } from '../src/db/schema.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

const password = 'correct-horse-1';

async function register() {
  const email = `del-${randomUUID()}@kairo.test`;
  const res = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email, password } });
  const { accessToken, user } = res.json() as { accessToken: string; user: { id: string } };
  return { email, token: accessToken, id: user.id };
}

/** One row in every table that holds a user's data, written the way the app and server write them. */
async function seed(userId: string, token: string) {
  const auth = { authorization: `Bearer ${token}` };
  await db.insert(profiles).values({ userId, data: { name: 'Test', monthlyIncome: 50000 } });
  await db.insert(plans).values({ userId, engine: 'template', data: { quests: [] } });
  await app.inject({
    method: 'POST',
    url: '/v1/sync',
    headers: auth,
    payload: {
      since: 0,
      changes: [
        { kind: 'meals', id: randomUUID(), data: { name: 'Coffee', proteinG: 1, calories: 40 }, updatedAt: 10 },
        { kind: 'transactions', id: randomUUID(), data: { type: 'expense', amount: 50, category: 'Food' }, updatedAt: 10 },
        { kind: 'workouts', id: randomUUID(), data: { title: 'Legs', exercises: [] }, updatedAt: 10 },
        { kind: 'state', id: 'game', data: { xp: 10 }, updatedAt: 10 },
      ],
    },
  });
  await db.insert(journalEntries).values({ userId, id: randomUUID(), day: '2026-12-05', source: 'typed', textEnc: 'x' });
  await db.insert(aiUsage).values({ userId, job: 'coach', model: `del-${userId}`, outcome: 'ok' });
  await db.insert(passwordResets).values({ userId, codeHash: 'h', expiresAt: new Date(Date.now() + 60_000) });
}

/** Every table with a user_id column (so a table added later is checked too), and its rows for this user. */
async function rowsLeft(userId: string): Promise<Record<string, number>> {
  const tables = await db.execute<{ table_name: string }>(
    sql`select table_name from information_schema.columns where table_schema = 'public' and column_name = 'user_id'`,
  );
  const left: Record<string, number> = {};
  for (const { table_name } of tables.rows) {
    const r = await db.execute<{ n: string }>(sql`select count(*)::text as n from ${sql.identifier(table_name)} where user_id = ${userId}`);
    left[table_name] = Number(r.rows[0]?.n ?? 0);
  }
  const u = await db.execute<{ n: string }>(sql`select count(*)::text as n from users where id = ${userId}`);
  left.users = Number(u.rows[0]?.n ?? 0);
  return left;
}

describe('delete account', () => {
  it('removes every row the user had and leaves other users alone', async () => {
    const me = await register();
    const other = await register();
    await seed(me.id, me.token);
    await seed(other.id, other.token);

    const before = await rowsLeft(me.id);
    // The seed reached every table; otherwise this test would prove nothing.
    for (const [table, n] of Object.entries(before)) expect(n, table).toBeGreaterThan(0);
    expect(Object.keys(before)).toEqual(expect.arrayContaining(['users', 'profiles', 'plans', 'records', 'journal_entries', 'ai_usage', 'refresh_tokens', 'password_resets']));

    const del = await app.inject({ method: 'DELETE', url: '/v1/me', payload: { password }, headers: { authorization: `Bearer ${me.token}` } });
    expect(del.statusCode).toBe(204);

    const after = await rowsLeft(me.id);
    for (const [table, n] of Object.entries(after)) expect(n, table).toBe(0);
    // ai_usage's foreign key is ON DELETE SET NULL: check the rows are gone, not just orphaned.
    expect(await db.select().from(aiUsage).where(eq(aiUsage.model, `del-${me.id}`))).toHaveLength(0);
    // The old session is dead and the email can sign up again from scratch.
    expect((await app.inject({ method: 'GET', url: '/v1/me', headers: { authorization: `Bearer ${me.token}` } })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: '/v1/auth/login', payload: { email: me.email, password } })).statusCode).toBe(401);

    const kept = await rowsLeft(other.id);
    for (const [table, n] of Object.entries(kept)) expect(n, table).toBeGreaterThan(0);
  });

  it('refuses without the right password and deletes nothing', async () => {
    const me = await register();
    await seed(me.id, me.token);
    const del = await app.inject({ method: 'DELETE', url: '/v1/me', payload: { password: 'wrong-password' }, headers: { authorization: `Bearer ${me.token}` } });
    expect(del.statusCode).toBe(400);
    expect((await rowsLeft(me.id)).records).toBeGreaterThan(0);
  });
});
