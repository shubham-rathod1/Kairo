import { desc, eq } from 'drizzle-orm';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';

import { aiConfigured } from '../ai/providers.js';
import { aiGate, quotaFor } from '../ai/quota.js';
import { recordUsage } from '../ai/usage.js';
import { AiAskModel } from '../ask/ai-model.js';
import { answerQuestion, AskSchema, buildContext, isCrisis, refused, screenQuestion, type AskModel, type AskReply } from '../ask/ask.js';
import { accessFor } from '../billing/access.js';
import { db } from '../db/client.js';
import { plans, profiles } from '../db/schema.js';
import type { Plan, Profile } from '../plans/types.js';

/** Swappable so tests can run the AI path without a real model or key. */
export const askAi: { model: AskModel; keyed: () => boolean } = {
  model: new AiAskModel(),
  keyed: () => aiConfigured('coach'),
};

/** Asks a minute per user. A setting so tests can lift it. */
export const askLimits = { perMinute: 3 };

/** Per signed-in user, not per IP, so one account cannot spread its asks over many phones. */
const byUser = (req: FastifyRequest) => (req.user as { sub?: string } | undefined)?.sub ?? req.ip;

export const askRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  /**
   * Ask Kairo: one short question about the user's own training, food, money or habits.
   * Trial and Pro only, a few a day. Every ask that reaches the screen counts, including turned-away ones.
   */
  app.post('/ask', { config: { rateLimit: { max: () => askLimits.perMinute, timeWindow: '1 minute', keyGenerator: byUser, hook: 'preHandler' } } }, async (req) => {
    const input = AskSchema.parse(req.body);
    const userId = req.user.sub;
    const access = await accessFor(userId);
    let quota = await quotaFor(userId, access, 'coach');
    const gate = await aiGate({ job: 'coach', access, quota, keyed: askAi.keyed() });
    if (!gate.ok) return { reply: { status: 'unavailable', reason: gate.reason } satisfies AskReply, quota, tier: access.tier };

    let reply: AskReply;
    if (isCrisis(input.question)) {
      reply = { status: 'support' };
    } else {
      const blocked = screenQuestion(input.question);
      if (blocked) {
        // Free to us, but it uses one of the day's asks, so probing the walls runs out fast.
        await recordUsage({ userId, job: 'coach', model: 'screen', outcome: `blocked:${blocked}`, price: { in: 0, out: 0 } });
        reply = refused(blocked);
      } else {
        const [p, plan] = await Promise.all([
          db.query.profiles.findFirst({ where: eq(profiles.userId, userId) }),
          db.query.plans.findFirst({ where: eq(plans.userId, userId), orderBy: desc(plans.createdAt) }),
        ]);
        const ctx = buildContext(input.topic, p?.data as Partial<Profile> | undefined, plan?.data as Plan | undefined, input.topic === 'wealth' ? input.spending : undefined);
        reply = await answerQuestion(input, ctx, askAi.model, userId);
      }
    }
    quota = await quotaFor(userId, access, 'coach');
    return { reply, quota, tier: access.tier };
  });
};
