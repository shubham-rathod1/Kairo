import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { buildApp } from '../src/app.js';
import { accessOf, needsCheck } from '../src/billing/access.js';
import { deleteSubscriber, fetchEntitlement, handleEvent, storeOf } from '../src/billing/revenuecat.js';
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
    config.REVENUECAT_SECRET_KEY = undefined;
    expect((await status()).tier).toBe('pro');
  });

  it('deletes the subscriber on account deletion, and treats an unknown one as done', async () => {
    const id = randomUUID();
    expect(await deleteSubscriber(id)).toBe(false); // no key: nothing to do
    config.REVENUECAT_SECRET_KEY = 'sk_test';
    const calls: string[] = [];
    const fake = (status: number) =>
      (async (url: string, init: RequestInit) => {
        calls.push(`${init.method} ${url}`);
        return new Response(null, { status });
      }) as unknown as typeof fetch;
    expect(await deleteSubscriber(id, fake(200))).toBe(true);
    expect(calls[0]).toBe(`DELETE https://api.revenuecat.com/v1/subscribers/${id}`);
    expect(await deleteSubscriber(id, fake(404))).toBe(true);
    await expect(deleteSubscriber(id, fake(500))).rejects.toThrow('revenuecat 500');
    config.REVENUECAT_SECRET_KEY = undefined;
  });

  it('finds the store for Google Play base plans', () => {
    expect(storeOf('kairo_pro:monthly', { kairo_pro: { store: 'play_store' } })).toBe('play_store');
    expect(storeOf('kairo_pro', { 'kairo_pro:yearly': { store: 'play_store' } })).toBe('play_store');
    expect(storeOf('kairo_pro:monthly', { 'kairo_pro:monthly': { store: 'play_store' } })).toBe('play_store');
    expect(storeOf('other', { kairo_pro: { store: 'play_store' } })).toBeNull();
    expect(storeOf(undefined, undefined)).toBeNull();
  });
});

describe('re-reading RevenueCat without webhooks', () => {
  const h = 3_600_000;
  afterEach(() => {
    vi.unstubAllGlobals();
    config.REVENUECAT_SECRET_KEY = undefined;
  });

  it('checks only subscribers, every 12 hours while paid and every 10 minutes after the period ends', () => {
    const now = Date.now();
    expect(needsCheck({ proUntil: null, proStore: null }, undefined, now)).toBe(false);
    const paid = { proUntil: new Date(now + 20 * day), proStore: 'play_store' };
    expect(needsCheck(paid, undefined, now)).toBe(true);
    expect(needsCheck(paid, now - 11 * h, now)).toBe(false);
    expect(needsCheck(paid, now - 13 * h, now)).toBe(true);
    const ended = { proUntil: new Date(now - 1000), proStore: 'play_store' };
    expect(needsCheck(ended, now - 5 * 60_000, now)).toBe(false);
    expect(needsCheck(ended, now - 11 * 60_000, now)).toBe(true);
  });

  it('picks up a renewal on the next status call once the stored period has ended', async () => {
    // Stored period ended yesterday; RevenueCat knows it renewed.
    await db.update(users).set({ proUntil: new Date(Date.now() - day), proStore: 'play_store' }).where(eq(users.id, userId));
    const until = '2099-02-01T00:00:00.000Z';
    const fake = vi.fn(async () => new Response(JSON.stringify({ subscriber: { entitlements: { pro: { expires_date: until, product_identifier: 'kairo_pro:monthly' } }, subscriptions: { kairo_pro: { store: 'play_store' } } } })));
    vi.stubGlobal('fetch', fake);
    config.REVENUECAT_SECRET_KEY = 'sk_test';
    expect(await status()).toMatchObject({ tier: 'pro', proUntil: until, store: 'play_store' });
    // Checked just now, so the next call doesn't ask again.
    await status();
    expect(fake).toHaveBeenCalledTimes(1);
  });

  it('keeps the stored answer when RevenueCat is unreachable', async () => {
    const other = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email: `b-${randomUUID()}@kairo.test`, password: 'correct-horse-1' } });
    const id = other.json().user.id;
    const until = new Date(Date.now() + 5 * day);
    await db.update(users).set({ createdAt: new Date(Date.now() - 10 * day), proUntil: until, proStore: 'play_store' }).where(eq(users.id, id));
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    config.REVENUECAT_SECRET_KEY = 'sk_test';
    const res = await app.inject({ url: '/v1/billing/status', headers: { authorization: `Bearer ${other.json().accessToken}` } });
    expect(res.json().access).toMatchObject({ tier: 'pro', proUntil: until.toISOString() });
  });

  it('turns Pro off after a refund once RevenueCat drops the entitlement', async () => {
    const other = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email: `b-${randomUUID()}@kairo.test`, password: 'correct-horse-1' } });
    const id = other.json().user.id;
    await db.update(users).set({ createdAt: new Date(Date.now() - 10 * day), proUntil: new Date(Date.now() + 20 * day), proStore: 'play_store' }).where(eq(users.id, id));
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ subscriber: { entitlements: {}, subscriptions: {} } }))));
    config.REVENUECAT_SECRET_KEY = 'sk_test';
    const res = await app.inject({ url: '/v1/billing/status', headers: { authorization: `Bearer ${other.json().accessToken}` } });
    expect(res.json().access.tier).toBe('free');
  });
});
