import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp, rateKey } from '../src/app.js';
import { db, pool } from '../src/db/client.js';
import { refreshTokens } from '../src/db/schema.js';
import { dedupeChanges } from '../src/routes/sync.js';
import { pruneExpired } from '../src/services/housekeeping.js';

let app: FastifyInstance;
let token: string;
let userId: string;

beforeAll(async () => {
  app = await buildApp();
  const res = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email: `s-${randomUUID()}@kairo.test`, password: 'correct-horse-1' } });
  token = res.json().accessToken;
  userId = app.jwt.decode<{ sub: string }>(token)!.sub;
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

type Row = { kind: string; id: string; data: Record<string, unknown>; updatedAt: number; deleted: boolean };
const sync = async (since: number, changes: object[]) => {
  const res = await app.inject({ method: 'POST', url: '/v1/sync', payload: { since, changes }, headers: { authorization: `Bearer ${token}` } });
  expect(res.statusCode).toBe(200);
  return res.json() as { cursor: number; changes: Row[] };
};

describe('sync at scale', () => {
  it('keeps one change per row: newest wins, first wins a tie', () => {
    const c = (id: string, updatedAt: number, name: string) => ({ kind: 'meals' as const, id, data: { name }, updatedAt, deleted: false });
    const out = dedupeChanges([c('a', 1, 'old'), c('a', 3, 'new'), c('a', 2, 'mid'), c('b', 5, 'first'), c('b', 5, 'second')]);
    expect(out).toHaveLength(2);
    expect(out.find((x) => x.id === 'a')!.data.name).toBe('new');
    expect(out.find((x) => x.id === 'b')!.data.name).toBe('first');
  });

  it('takes 1000 rows in one request, with the same row twice', async () => {
    const changes = Array.from({ length: 999 }, (_, i) => ({ kind: 'meals', id: `bulk-${i}`, data: { name: `Meal ${i}` }, updatedAt: 10 }));
    changes.push({ kind: 'meals', id: 'bulk-0', data: { name: 'Edited' }, updatedAt: 11 });
    const res = await sync(0, changes);
    // Nothing echoed back: the phone already has what it sent.
    expect(res.changes.filter((c) => c.id.startsWith('bulk-'))).toHaveLength(0);
    const all = (await sync(0, [])).changes.filter((c) => c.id.startsWith('bulk-'));
    expect(all).toHaveLength(999);
    expect(all.find((c) => c.id === 'bulk-0')!.data.name).toBe('Edited');
  });

  it('still returns the newer server row when a stale change loses', async () => {
    await sync(0, [{ kind: 'transactions', id: 'lww', data: { amount: 900 }, updatedAt: 200 }]);
    const res = await sync(0, [{ kind: 'transactions', id: 'lww', data: { amount: 100 }, updatedAt: 100 }]);
    expect(res.changes.find((c) => c.id === 'lww')).toMatchObject({ updatedAt: 200, data: { amount: 900 } });
  });

  it('returns what another phone wrote in the same pull', async () => {
    const first = await sync(0, [{ kind: 'workouts', id: 'phone-a', data: { title: 'Push' }, updatedAt: 5 }]);
    const phoneB = await sync(first.cursor - 1, [{ kind: 'workouts', id: 'phone-b', data: { title: 'Pull' }, updatedAt: 6 }]);
    expect(phoneB.changes.some((c) => c.id === 'phone-a')).toBe(true);
    expect(phoneB.changes.some((c) => c.id === 'phone-b')).toBe(false);
  });

  it('stores a delete inside a batch as an empty tombstone', async () => {
    await sync(0, [
      { kind: 'meals', id: 'tomb', data: { name: 'Dal' }, updatedAt: 1 },
      { kind: 'meals', id: 'tomb', data: { name: 'Dal' }, updatedAt: 2, deleted: true },
    ]);
    expect((await sync(0, [])).changes.find((c) => c.id === 'tomb')).toMatchObject({ deleted: true, data: {}, updatedAt: 2 });
  });
});

describe('rate limits', () => {
  it('counts signed-in requests per account and the rest per IP', () => {
    const req = (authorization?: string) => ({ headers: authorization ? { authorization } : {}, ip: '10.0.0.1' }) as never;
    expect(rateKey(app, req(`Bearer ${token}`))).toBe(`u:${userId}`);
    expect(rateKey(app, req())).toBe('ip:10.0.0.1');
    expect(rateKey(app, req('Bearer forged.token.here'))).toBe('ip:10.0.0.1');
  });
});

describe('housekeeping', () => {
  it('prunes refresh tokens long past expiry and keeps live ones', async () => {
    const old = randomUUID();
    await db.insert(refreshTokens).values({ userId, tokenHash: `old-${old}`, family: randomUUID(), expiresAt: new Date(Date.now() - 31 * 86_400_000) });
    const before = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));
    const n = await pruneExpired();
    expect(n.tokens).toBeGreaterThanOrEqual(1);
    const after = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));
    expect(after).toHaveLength(before.length - 1);
    expect(after.some((r) => r.tokenHash === `old-${old}`)).toBe(false);
  });
});
