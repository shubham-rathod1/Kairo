import { eq } from 'drizzle-orm';

import { config } from '../config.js';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';

/**
 * RevenueCat sits between the app and both stores (Google Play now, App Store later), so the server
 * only ever needs one answer: until when is this user's Pro entitlement active? The app logs in to
 * RevenueCat with the Kairo user id, so RevenueCat's app_user_id is our users.id.
 */
export type Entitlement = { expiresAt: Date | null; active: boolean; store: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads the subscriber from RevenueCat's REST API (the source of truth). Null when no key is set. */
export async function fetchEntitlement(appUserId: string, fetchImpl: typeof fetch = fetch): Promise<Entitlement | null> {
  if (!config.REVENUECAT_SECRET_KEY) return null;
  const res = await fetchImpl(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`, {
    headers: { authorization: `Bearer ${config.REVENUECAT_SECRET_KEY}`, accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`revenuecat ${res.status}`);
  const body = (await res.json()) as {
    subscriber?: {
      entitlements?: Record<string, { expires_date: string | null; product_identifier?: string }>;
      subscriptions?: Record<string, { store?: string }>;
    };
  };
  const ent = body.subscriber?.entitlements?.[config.REVENUECAT_ENTITLEMENT];
  if (!ent) return { expiresAt: null, active: false, store: null };
  const store = storeOf(ent.product_identifier, body.subscriber?.subscriptions);
  // expires_date null = lifetime / non-expiring grant.
  const expiresAt = ent.expires_date ? new Date(ent.expires_date) : new Date('9999-12-31T00:00:00Z');
  return { expiresAt, active: expiresAt.getTime() > Date.now(), store };
}

/**
 * Which store sold the entitlement's product. Google Play subscriptions show up as
 * "product:base-plan" in some places and "product" in others, so match either way.
 */
export function storeOf(productId: string | undefined, subs: Record<string, { store?: string }> | undefined): string | null {
  if (!productId || !subs) return null;
  const base = productId.split(':')[0];
  const key = [productId, base].find((k) => subs[k]) ?? Object.keys(subs).find((k) => k.split(':')[0] === base);
  return (key && subs[key]?.store) || null;
}

/** Remove the subscriber (purchase history and attributes) from RevenueCat. A store subscription itself is cancelled in the store. */
export async function deleteSubscriber(appUserId: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  if (!config.REVENUECAT_SECRET_KEY || !UUID.test(appUserId)) return false;
  const res = await fetchImpl(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${config.REVENUECAT_SECRET_KEY}`, accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  // 404: RevenueCat never saw this user (never opened the paywall). Nothing to remove.
  if (!res.ok && res.status !== 404) throw new Error(`revenuecat ${res.status}`);
  return true;
}

export async function saveEntitlement(userId: string, e: Entitlement) {
  await db.update(users).set({ proUntil: e.expiresAt, proStore: e.store, updatedAt: new Date() }).where(eq(users.id, userId));
}

/** Pull the latest status for one user from RevenueCat and store it. Returns false if RevenueCat isn't set up. */
export async function refreshUser(userId: string, fetchImpl?: typeof fetch): Promise<boolean> {
  const e = await fetchEntitlement(userId, fetchImpl);
  if (!e) return false;
  await saveEntitlement(userId, e);
  return true;
}

/** Event types that carry a new expiry for the entitlement. */
const EXPIRY_EVENTS = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'PRODUCT_CHANGE',
  'UNCANCELLATION',
  'NON_RENEWING_PURCHASE',
  'EXPIRATION',
  'SUBSCRIPTION_EXTENDED',
  'TEMPORARY_ENTITLEMENT_GRANT',
]);

export type WebhookEvent = {
  type?: string;
  app_user_id?: string;
  original_app_user_id?: string;
  aliases?: string[];
  expiration_at_ms?: number | null;
  store?: string;
  entitlement_ids?: string[] | null;
};

/** The Kairo user an event is about, if any of its ids is one of ours. */
export async function userForEvent(ev: WebhookEvent): Promise<string | null> {
  const ids = [ev.app_user_id, ev.original_app_user_id, ...(ev.aliases ?? [])].filter((x): x is string => !!x && UUID.test(x));
  for (const id of ids) {
    const u = await db.query.users.findFirst({ where: eq(users.id, id), columns: { id: true } });
    if (u) return u.id;
  }
  return null;
}

/**
 * Handle one webhook event. With a secret key we re-read the subscriber, which is safe against events
 * arriving out of order. Without one we take the event's own expiry.
 */
export async function handleEvent(ev: WebhookEvent, fetchImpl?: typeof fetch): Promise<'updated' | 'ignored' | 'unknown-user'> {
  const userId = await userForEvent(ev);
  if (!userId) return 'unknown-user';
  if (await refreshUser(userId, fetchImpl)) return 'updated';
  if (!ev.type || !EXPIRY_EVENTS.has(ev.type)) return 'ignored';
  if (ev.entitlement_ids && !ev.entitlement_ids.includes(config.REVENUECAT_ENTITLEMENT)) return 'ignored';
  const expiresAt = ev.expiration_at_ms ? new Date(ev.expiration_at_ms) : new Date('9999-12-31T00:00:00Z');
  await saveEntitlement(userId, { expiresAt, active: expiresAt.getTime() > Date.now(), store: ev.store?.toLowerCase() ?? null });
  return 'updated';
}
