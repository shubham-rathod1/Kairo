import { timingSafeEqual } from 'node:crypto';

import type { FastifyPluginAsync } from 'fastify';

import { accessFor, markChecked } from '../billing/access.js';
import { handleEvent, refreshUser, type WebhookEvent } from '../billing/revenuecat.js';
import { config } from '../config.js';

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export const billingRoutes: FastifyPluginAsync = async (app) => {
  /**
   * RevenueCat webhook. RevenueCat sends the Authorization header we set in its dashboard.
   * Always 200 for events we understand or can't place, so RevenueCat doesn't retry forever;
   * 5xx only when our own write failed, so it does retry.
   */
  app.post('/billing/revenuecat', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (req, reply) => {
    const expected = config.REVENUECAT_WEBHOOK_AUTH;
    const got = req.headers.authorization ?? '';
    if (!expected || !same(got, expected)) return reply.code(401).send({ error: 'unauthorized' });
    const event = (req.body as { event?: WebhookEvent } | undefined)?.event;
    if (!event) return reply.code(400).send({ error: 'bad_request', message: 'No event' });
    const result = await handleEvent(event);
    req.log.info({ type: event.type, result }, 'revenuecat event');
    return { ok: true, result };
  });

  /** The signed-in user's AI access: trial, Pro or free. */
  app.get('/billing/status', { onRequest: app.authenticate }, async (req) => ({ access: await accessFor(req.user.sub) }));

  /**
   * Called by the app right after a purchase or restore, so Pro switches on without waiting for the
   * webhook. Reads RevenueCat's own record; the app's word alone never grants Pro.
   */
  app.post('/billing/sync', { onRequest: app.authenticate, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    try {
      if (await refreshUser(req.user.sub)) markChecked(req.user.sub);
    } catch (e) {
      req.log.warn({ err: e instanceof Error ? e.message : e }, 'revenuecat refresh failed');
    }
    return { access: await accessFor(req.user.sub) };
  });
};
