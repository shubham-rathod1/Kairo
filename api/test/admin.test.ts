import { randomUUID } from 'node:crypto';

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Set before the app (and its config) is loaded.
const TOKEN = 'a'.repeat(48);
process.env.ADMIN_TOKEN = TOKEN;

let app: FastifyInstance;
let endPool: () => Promise<void>;

beforeAll(async () => {
  const { buildApp } = await import('../src/app.js');
  const { pool } = await import('../src/db/client.js');
  endPool = () => pool.end();
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
  await endPool();
});

describe('admin dashboard', () => {
  it('needs the token', async () => {
    expect((await app.inject({ url: '/v1/admin/stats' })).statusCode).toBe(401);
    expect((await app.inject({ url: '/v1/admin/stats', headers: { authorization: 'Bearer nope' } })).statusCode).toBe(401);
  });

  it('counts sign-ups, activity, requests and app errors', async () => {
    const email = `admin-${randomUUID()}@kairo.test`;
    const reg = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email, password: 'correct-horse-1' } });
    expect(reg.statusCode).toBe(201);
    const { accessToken } = reg.json();
    await app.inject({
      method: 'POST',
      url: '/v1/sync',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { since: 0, changes: [{ kind: 'meals', id: randomUUID(), data: { name: 'eggs' }, updatedAt: Date.now(), deleted: false }] },
    });
    await app.inject({ method: 'POST', url: '/v1/client-errors', payload: { message: 'boom', fatal: true, version: '1.2.3' } });

    const res = await app.inject({ url: '/v1/admin/stats', headers: { authorization: `Bearer ${TOKEN}` } });
    expect(res.statusCode).toBe(200);
    const d = res.json();
    expect(d.product.users.total).toBeGreaterThanOrEqual(1);
    expect(d.product.users.new_24h).toBeGreaterThanOrEqual(1);
    expect(d.product.active.dau).toBeGreaterThanOrEqual(1);
    expect(d.product.daily).toHaveLength(30);
    expect(d.api.routes.some((r: { route: string }) => r.route === 'POST /v1/auth/register')).toBe(true);
    expect(d.api.clientErrors.recent[0]).toMatchObject({ message: 'boom', fatal: true, version: '1.2.3' });
    // Route patterns only: no raw URLs, ids or emails in the metrics.
    expect(JSON.stringify(d.api)).not.toContain(email);
  });

  it('serves the page with a strict script policy', async () => {
    const res = await app.inject({ url: '/admin' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(String(res.headers['content-security-policy'])).toMatch(/script-src 'sha256-/);
  });
});
