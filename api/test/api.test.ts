import { randomUUID } from 'node:crypto';

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';
import { pool } from '../src/db/client.js';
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
    expect(weak.json().message).toMatch(/8 characters/);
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
    expect((await post('/v1/auth/password/reset', { email, code: code === '000000' ? '111111' : '000000', password: 'new-password-2' })).statusCode).toBe(400);
    const ok = await post('/v1/auth/password/reset', { email, code, password: 'new-password-2' });
    expect(ok.statusCode).toBe(200);
    expect((await post('/v1/auth/password/reset', { email, code, password: 'again-again-3' })).statusCode).toBe(400);
    expect((await post('/v1/auth/login', { email, password: 'new-password-2' })).statusCode).toBe(200);
  });
});

describe('plans and sync', () => {
  let token: string;
  beforeAll(async () => {
    token = (await post('/v1/auth/login', { email, password: 'new-password-2' })).json().accessToken;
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

  it('deletes the account', async () => {
    const del = await app.inject({ method: 'DELETE', url: '/v1/me', payload: { password: 'new-password-2' }, headers: { authorization: `Bearer ${token}` } });
    expect(del.statusCode).toBe(204);
    expect((await post('/v1/auth/login', { email, password: 'new-password-2' })).statusCode).toBe(401);
  });
});
