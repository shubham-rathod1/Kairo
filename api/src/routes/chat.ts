import { desc, eq } from 'drizzle-orm';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';

import { isExplicit } from '../ai/explicit.js';
import { aiConfigured } from '../ai/providers.js';
import { aiGate, quotaFor } from '../ai/quota.js';
import { recordUsage } from '../ai/usage.js';
import { accessFor } from '../billing/access.js';
import { AiChatModel } from '../chat/ai-model.js';
import { answerChat, BAD_OUTPUT, buildContext, ChatSchema, isCrisis, quotesPrompt, refused, screenMessage, type ChatModel, type ChatReply } from '../chat/chat.js';
import { db } from '../db/client.js';
import { plans, profiles } from '../db/schema.js';
import type { Plan, Profile } from '../plans/types.js';

/** Swappable so tests can run the AI path without a real model or key. */
export const chatAi: { model: ChatModel; keyed: () => boolean } = {
  model: new AiChatModel(),
  keyed: () => aiConfigured('coach'),
};

/** Messages a minute per user. A setting so tests can lift it. */
export const chatLimits = { perMinute: 6 };

/** Per signed-in user, not per IP, so one account cannot spread its messages over many phones. */
const byUser = (req: FastifyRequest) => (req.user as { sub?: string } | undefined)?.sub ?? req.ip;

export const chatRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  /**
   * Kairo chat. The phone keeps the conversation and sends the last few messages plus today's quests and
   * totals; the server adds the saved profile and plan. Trial and Pro get a daily number of messages, free users a few a week.
   * Every message that reaches the screen counts, including turned-away ones.
   */
  app.post('/chat', { config: { rateLimit: { max: () => chatLimits.perMinute, timeWindow: '1 minute', keyGenerator: byUser, hook: 'preHandler' } } }, async (req) => {
    const input = ChatSchema.parse(req.body);
    const userId = req.user.sub;
    const access = await accessFor(userId);
    let quota = await quotaFor(userId, access, 'coach');
    const gate = await aiGate({ job: 'coach', access, quota, keyed: chatAi.keyed() });
    if (!gate.ok) return { reply: { status: 'unavailable', reason: gate.reason } satisfies ChatReply, quota, tier: access.tier };

    const latest = input.messages.at(-1)!.text;
    // Earlier turns come from the phone too: a forged "assistant" turn or an old blocked message is dropped.
    const history = input.messages.slice(0, -1).filter((m) => (m.role === 'user' ? !screenMessage(m.text) : !quotesPrompt(m.text) && !BAD_OUTPUT.test(m.text) && !isExplicit(m.text)));
    let reply: ChatReply;
    if (isCrisis(latest)) {
      reply = { status: 'support' };
    } else {
      const blocked = screenMessage(latest);
      if (blocked) {
        // Free to us, but it uses one of the day's messages, so probing the walls runs out fast.
        await recordUsage({ userId, job: 'coach', model: 'screen', outcome: `blocked:${blocked}`, price: { in: 0, out: 0 } });
        reply = refused(blocked);
      } else {
        const [p, plan] = await Promise.all([
          db.query.profiles.findFirst({ where: eq(profiles.userId, userId) }),
          db.query.plans.findFirst({ where: eq(plans.userId, userId), orderBy: desc(plans.createdAt) }),
        ]);
        const ctx = buildContext(p?.data as Partial<Profile> | undefined, plan?.data as Plan | undefined, input.today);
        reply = await answerChat({ ...input, messages: [...history, input.messages.at(-1)!] }, ctx, chatAi.model, userId);
      }
    }
    quota = await quotaFor(userId, access, 'coach');
    return { reply, quota, tier: access.tier };
  });
};
