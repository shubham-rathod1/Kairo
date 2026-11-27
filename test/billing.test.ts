import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';
import { accessOf } from '../src/billing/access.js';
import { fetchEntitlement, handleEvent } from '../src/billing/revenuecat.js';
import { config } from '../src/config.js';
import { db, pool } from '../src/db/client.js';
import { users } from '../src/db/schema.js';

let app: FastifyInstance;
let token: string;
let userId: string;
const AUTH = 'Bearer rc-test-secret';
const day = 86_400_000;

beforeAll(async () => {
  config.REVENUECAT_WEBHOOK_AUTH = AUTH;
  app = await buildApp();
  const res = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email: `b-${randomUUID()}@kairo.test`, password: 'correct-horse-1' } });
  token = res.json().accessToken;
  userId = res.json().user.id;
  // Trial already over, so only a subscription can give Pro.
  await db.update(users).set({ createdAt: new Date(Date.now() - 10 * day) }).where(eq(users.id, userId));
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

const hook = (event: object, auth = AUTH) => app.inject({ method: 'POST', url: '/v1/billing/revenuecat', headers: { authorization: auth }, payload: { event } });
const status = async () => (await app.inject({ url: '/v1/billing/status', headers: { authorization: `Bearer ${token}` } })).json().access;

describe('access', () => {
  const base = { plan: 'free', proUntil: null, proStore: null };
  it('gives a 7-day trial, then free, and Pro while paid or granted', () => {
    const now = Date.now();
    expect(accessOf({ ...base, createdAt: new Date(now - 2 * day) }, now).tier).toBe('trial');
    expect(accessOf({ ...base, createdAt: new Date(now - 8 * day) }, now).tier).toBe('free');
    expect(accessOf({ ...base, createdAt: new Date(now - 8 * day), proUntil: new Date(now + day) }, now).tier).toBe('pro');
    expect(accessOf({ ...base, createdAt: new Date(now - 8 * day), proUntil: new Date(now - 1) }, now).tier).toBe('free');
    expect(accessOf({ ...base, plan: 'pro', createdAt: new Date(now - 99 * day) }, now).tier).toBe('pro');
  });
});

describe('RevenueCat webhook', () => {
  it('rejects calls without the shared secret', async () => {
    expect((await hook({ type: 'INITIAL_PURCHASE', app_user_id: userId }, 'Bearer wrong')).statusCode).toBe(401);
    expect((await status()).tier).toBe('free');
  });

  it('turns Pro on for a purchase and off at expiration', async () => {
    const until = Date.now() + 30 * day;
    const res = await hook({ type: 'INITIAL_PURCHASE', app_user_id: userId, expiration_at_ms: until, store: 'PLAY_STORE', entitlement_ids: ['pro'] });
    expect(res.json()).toEqual({ ok: true, result: 'updated' });
    expect(await status()).toMatchObject({ tier: 'pro', store: 'play_store', proUntil: new Date(until).toISOString() });
    await hook({ type: 'EXPIRATION', app_user_id: userId, expiration_at_ms: Date.now() - 1000, store: 'PLAY_STORE', entitlement_ids: ['pro'] });
    expect((await status()).tier).toBe('free');
  });

  it('finds the user through an alias and ignores other users and other entitlements', async () => {
    expect((await hook({ type: 'RENEWAL', app_user_id: '$RCAnonymousID:abc', aliases: [userId], expiration_at_ms: Date.now() + day, entitlement_ids: ['pro'] })).json().result).toBe('updated');
    expect((await hook({ type: 'RENEWAL', app_user_id: randomUUID(), expiration_at_ms: Date.now() + day })).json().result).toBe('unknown-user');
    expect(await handleEvent({ type: 'RENEWAL', app_user_id: userId, entitlement_ids: ['something-else'] })).toBe('ignored');
    expect(await handleEvent({ type: 'CANCELLATION', app_user_id: userId })).toBe('ignored');
  });
});

describe('RevenueCat REST', () => {
  it('reads the entitlement expiry and store', async () => {
    config.REVENUECAT_SECRET_KEY = 'sk_test';
    const fake = (async (url: string, init: RequestInit) => {
      expect(url).toContain(userId);
      expect((init.headers as Record<string, string>).authorization).toBe('Bearer sk_test');
      return new Response(
        JSON.stringify({ subscriber: { entitlements: { pro: { expires_date: '2099-01-01T00:00:00Z', product_identifier: 'kairo_pro_monthly' } }, subscriptions: { kairo_pro_monthly: { store: 'play_store' } } } }),
      );
    }) as unknown as typeof fetch;
    expect(await fetchEntitlement(userId, fake)).toEqual({ expiresAt: new Date('2099-01-01T00:00:00Z'), active: true, store: 'play_store' });
    expect(await handleEvent({ type: 'TEST', app_user_id: userId }, fake)).toBe('updated');
    expect((await status()).tier).toBe('pro');
    config.REVENUECAT_SECRET_KEY = undefined;
  });
});
