import { randomUUID } from 'node:crypto';

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';
import { db, pool } from '../src/db/client.js';
import { records } from '../src/db/schema.js';
import { testOutbox } from '../src/lib/mailer.js';

let app: FastifyInstance;
const email = `t-${randomUUID()}@kairo.test`;
const password = 'correct-horse-1';

beforeAll(async () => {
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

const post = (url: string, payload: object, token?: string) =>
  app.inject({ method: 'POST', url, payload, headers: token ? { authorization: `Bearer ${token}` } : {} });

describe('auth', () => {
  let session: { accessToken: string; refreshToken: string };

  it('registers and rejects duplicates and weak passwords', async () => {
    const res = await post('/v1/auth/register', { email, password });
    expect(res.statusCode).toBe(201);
    session = res.json();
    expect(session.accessToken).toBeTruthy();
    expect((await post('/v1/auth/register', { email, password })).statusCode).toBe(409);
    const weak = await post('/v1/auth/register', { email: `w-${email}`, password: 'short' });
    expect(weak.statusCode).toBe(400);
    expect(weak.json().message).toMatch(/10 characters/);
  });

  it('logs in and rejects a wrong password', async () => {
    expect((await post('/v1/auth/login', { email, password })).statusCode).toBe(200);
    expect((await post('/v1/auth/login', { email, password: 'nope-nope' })).statusCode).toBe(401);
  });

  it('protects routes', async () => {
    expect((await app.inject({ url: '/v1/me' })).statusCode).toBe(401);
    const me = await app.inject({ url: '/v1/me', headers: { authorization: `Bearer ${session.accessToken}` } });
    expect(me.json().user.email).toBe(email);
  });

  it('rotates refresh tokens and detects reuse', async () => {
    const first = await post('/v1/auth/refresh', { refreshToken: session.refreshToken });
    expect(first.statusCode).toBe(200);
    const rotated = first.json();
    // Replaying the old token revokes the family, including the new one.
    expect((await post('/v1/auth/refresh', { refreshToken: session.refreshToken })).json().error).toBe('refresh_reused');
    expect((await post('/v1/auth/refresh', { refreshToken: rotated.refreshToken })).statusCode).toBe(401);
  });

  it('logs out', async () => {
    const s = (await post('/v1/auth/login', { email, password })).json();
    expect((await post('/v1/auth/logout', { refreshToken: s.refreshToken })).statusCode).toBe(204);
    expect((await post('/v1/auth/refresh', { refreshToken: s.refreshToken })).statusCode).toBe(401);
  });

  it('resets a password with an emailed code', async () => {
    expect((await post('/v1/auth/password/forgot', { email: 'nobody@kairo.test' })).statusCode).toBe(200);
    await post('/v1/auth/password/forgot', { email });
    const code = /(\d{6})/.exec(testOutbox.at(-1)!.text)![1]!;
    expect((await post('/v1/auth/password/reset', { email, code: code === '000000' ? '111111' : '000000', password: 'river-lamp-orbit-2' })).statusCode).toBe(400);
    const ok = await post('/v1/auth/password/reset', { email, code, password: 'river-lamp-orbit-2' });
    expect(ok.statusCode).toBe(200);
    expect((await post('/v1/auth/password/reset', { email, code, password: 'cedar-moon-glass-3' })).statusCode).toBe(400);
    expect((await post('/v1/auth/login', { email, password: 'river-lamp-orbit-2' })).statusCode).toBe(200);
  });
});

describe('plans and sync', () => {
  let token: string;
  beforeAll(async () => {
    token = (await post('/v1/auth/login', { email, password: 'river-lamp-orbit-2' })).json().accessToken;
  });

  it('builds a plan from a profile', async () => {
    const res = await post('/v1/plans', { name: 'Ren', age: 24, profession: 'Engineer', monthlyIncome: 50000, dreams: ['Run a marathon'] }, token);
    expect(res.statusCode).toBe(200);
    expect(res.json().plan.money.saveTargetPct).toBe(20);
    const latest = await app.inject({ url: '/v1/plans/latest', headers: { authorization: `Bearer ${token}` } });
    expect(latest.json().plan.dreams[0].dream).toBe('Run a marathon');
  });

  it('syncs with last-write-wins', async () => {
    const a = await post('/v1/sync', { since: 0, changes: [{ kind: 'meals', id: 'm1', data: { name: 'Dal' }, updatedAt: 10 }] }, token);
    const cursor = a.json().cursor;
    await post('/v1/sync', { since: cursor, changes: [{ kind: 'meals', id: 'm1', data: { name: 'Old' }, updatedAt: 5 }] }, token);
    const all = (await post('/v1/sync', { since: 0, changes: [] }, token)).json();
    expect(all.changes.find((c: { id: string }) => c.id === 'm1').data.name).toBe('Dal');
  });

  it('a row committed just before the cursor still reaches the next pull', async () => {
    const first = (await post('/v1/sync', { since: 0, changes: [] }, token)).json();
    const userId = app.jwt.decode<{ sub: string }>(token)!.sub;
    // Another phone's sync that started before ours but committed after our pull.
    await db.insert(records).values({ userId, kind: 'meals', id: 'late', data: { name: 'Late' }, updatedAt: 1, deleted: false, serverSeenAt: first.cursor - 1000 });
    const next = (await post('/v1/sync', { since: first.cursor, changes: [] }, token)).json();
    expect(next.changes.some((c: { id: string }) => c.id === 'late')).toBe(true);
  });

  it('syncs baskets and an entry tagged with one; a deleted basket leaves the entry as it was', async () => {
    const basketId = randomUUID();
    const txnId = randomUUID();
    const basket = { id: basketId, day: '2026-12-19', at: 1, name: 'Goa trip', type: 'expense' };
    const txn = { id: txnId, day: '2026-12-19', at: 2, type: 'expense', amount: 1500, category: 'Transport', basketId };
    const res = await post('/v1/sync', { since: 0, changes: [{ kind: 'baskets', id: basketId, data: basket, updatedAt: 100 }, { kind: 'transactions', id: txnId, data: txn, updatedAt: 100 }] }, token);
    expect(res.statusCode).toBe(200);
    const all = (await post('/v1/sync', { since: 0, changes: [] }, token)).json().changes as { kind: string; id: string; data: Record<string, unknown>; deleted: boolean }[];
    expect(all.find((c) => c.id === basketId)).toMatchObject({ kind: 'baskets', data: { name: 'Goa trip', type: 'expense' }, deleted: false });
    expect(all.find((c) => c.id === txnId)?.data).toMatchObject({ amount: 1500, basketId });

    // Deleting the basket is a tombstone for the basket only; the entry and its amount are untouched.
    await post('/v1/sync', { since: 0, changes: [{ kind: 'baskets', id: basketId, data: basket, updatedAt: 200, deleted: true }] }, token);
    const after = (await post('/v1/sync', { since: 0, changes: [] }, token)).json().changes as { kind: string; id: string; data: Record<string, unknown>; deleted: boolean }[];
    expect(after.find((c) => c.id === basketId)?.deleted).toBe(true);
    expect(after.find((c) => c.id === txnId)).toMatchObject({ deleted: false, data: { amount: 1500 } });
  });

  it('syncs an edited and then deleted transaction to another phone', async () => {
    const id = randomUUID();
    const txn = { id, day: '2026-11-10', at: 1, type: 'expense', amount: 1200, category: 'Food', note: 'Dinner out' };
    const phoneA = await post('/v1/sync', { since: 0, changes: [{ kind: 'transactions', id, data: txn, updatedAt: 100 }] }, token);
    // Phone B starts from the same point and sees the original.
    const phoneB = phoneA.json().cursor - 1;
    const find = (res: { json: () => { changes: { id: string }[] } }) => res.json().changes.find((c) => c.id === id) as { data: Record<string, unknown>; deleted: boolean; updatedAt: number } | undefined;

    // Phone A edits it: same id, newer updatedAt.
    const edited = await post('/v1/sync', { since: phoneA.json().cursor, changes: [{ kind: 'transactions', id, data: { ...txn, amount: 900, category: 'Groceries' }, updatedAt: 200 }] }, token);
    expect(edited.statusCode).toBe(200);
    let seen = find(await post('/v1/sync', { since: phoneB, changes: [] }, token));
    expect(seen?.data).toMatchObject({ amount: 900, category: 'Groceries' });
    expect(seen?.deleted).toBe(false);

    // A stale copy of the old version from a third phone does not undo the edit.
    await post('/v1/sync', { since: 0, changes: [{ kind: 'transactions', id, data: txn, updatedAt: 150 }] }, token);
    expect(find(await post('/v1/sync', { since: 0, changes: [] }, token))?.data.amount).toBe(900);

    // Phone A deletes it: the server keeps a tombstone with no amount or note.
    await post('/v1/sync', { since: 0, changes: [{ kind: 'transactions', id, data: { ...txn, amount: 900 }, updatedAt: 300, deleted: true }] }, token);
    seen = find(await post('/v1/sync', { since: phoneB, changes: [] }, token));
    expect(seen?.deleted).toBe(true);
    expect(seen?.updatedAt).toBe(300);
    expect(seen?.data).toEqual({});

    // An older edit arriving late cannot bring it back.
    await post('/v1/sync', { since: 0, changes: [{ kind: 'transactions', id, data: txn, updatedAt: 250 }] }, token);
    expect(find(await post('/v1/sync', { since: 0, changes: [] }, token))?.deleted).toBe(true);
  });

  it('deleting an expense keeps the income logged next to it (regression)', async () => {
    const e = randomUUID();
    const i = randomUUID();
    await post('/v1/sync', { since: 0, changes: [
      { kind: 'transactions', id: e, data: { id: e, day: '2026-11-28', at: 1, type: 'expense', amount: 250, category: 'Food' }, updatedAt: 10 },
      { kind: 'transactions', id: i, data: { id: i, day: '2026-11-28', at: 2, type: 'income', amount: 5000, category: 'Salary' }, updatedAt: 10 },
    ] }, token);
    await post('/v1/sync', { since: 0, changes: [{ kind: 'transactions', id: e, data: {}, updatedAt: 20, deleted: true }] }, token);
    const all = (await post('/v1/sync', { since: 0, changes: [] }, token)).json().changes as { id: string; deleted: boolean; data: Record<string, unknown> }[];
    expect(all.find((c) => c.id === e)?.deleted).toBe(true);
    expect(all.find((c) => c.id === i)).toMatchObject({ deleted: false, data: { type: 'income', amount: 5000 } });
  });

  it('edits and deletes workouts and meals the same way', async () => {
    const w = randomUUID();
    const m = randomUUID();
    await post('/v1/sync', { since: 0, changes: [
      { kind: 'workouts', id: w, data: { title: 'Push', exercises: [] }, updatedAt: 10 },
      { kind: 'meals', id: m, data: { name: 'Dal', proteinG: 12, calories: 300 }, updatedAt: 10 },
    ] }, token);
    await post('/v1/sync', { since: 0, changes: [
      { kind: 'workouts', id: w, data: { title: 'Pull', exercises: [] }, updatedAt: 20 },
      { kind: 'meals', id: m, data: { name: 'Dal' }, updatedAt: 20, deleted: true },
    ] }, token);
    const all = (await post('/v1/sync', { since: 0, changes: [] }, token)).json().changes as { id: string; data: Record<string, unknown>; deleted: boolean }[];
    expect(all.find((c) => c.id === w)?.data.title).toBe('Pull');
    expect(all.find((c) => c.id === m)).toMatchObject({ deleted: true, data: {} });
  });

  it('deletes the account', async () => {
    const del = await app.inject({ method: 'DELETE', url: '/v1/me', payload: { password: 'river-lamp-orbit-2' }, headers: { authorization: `Bearer ${token}` } });
    expect(del.statusCode).toBe(204);
    expect((await post('/v1/auth/login', { email, password: 'river-lamp-orbit-2' })).statusCode).toBe(401);
  });
});

describe('client error reports', () => {
  it('takes a crash report without sign-in and refuses junk', async () => {
    expect((await post('/v1/client-errors', { message: 'TypeError: x is undefined', stack: 'at Quests', fatal: true, version: '1.0.0', platform: 'android' })).statusCode).toBe(204);
    expect((await post('/v1/client-errors', { stack: 'no message' })).statusCode).toBe(400);
  });
});
