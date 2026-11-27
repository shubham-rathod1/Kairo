import type { FastifyPluginAsync } from 'fastify';

import { aiConfigured } from '../ai/providers.js';
import { aiGate, quotaFor } from '../ai/quota.js';
import { accessFor } from '../billing/access.js';
import { AiMoneyModel } from '../money/ai-model.js';
import { buildMoneyInsight, factsOf, ruleInsight, SpendingSchema, type MoneyModel } from '../money/insight.js';

/** Swappable so tests can run the AI path without a real model or key. */
export const moneyAi: { model: MoneyModel; keyed: () => boolean } = {
  model: new AiMoneyModel(),
  keyed: () => aiConfigured('money'),
};

export const moneyRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  /**
   * Read this month's spending. Everyone gets the rule-based read for free; during the trial and with Pro
   * the AI writes it instead. Nothing is stored: the phone keeps the latest read.
   */
  app.post('/money/insight', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    const s = SpendingSchema.parse(req.body);
    const userId = req.user.sub;
    const access = await accessFor(userId);
    let quota = await quotaFor(userId, access, 'money');
    const gate = await aiGate({ job: 'money', access, quota, keyed: moneyAi.keyed() });
    const insight = gate.ok ? await buildMoneyInsight(s, moneyAi.model, userId) : ruleInsight(s, factsOf(s), gate.reason);
    if (gate.ok) quota = await quotaFor(userId, access, 'money');
    return { insight, quota, tier: access.tier };
  });
};
