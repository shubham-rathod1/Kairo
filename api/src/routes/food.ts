import type { FastifyPluginAsync } from 'fastify';

import { aiConfigured } from '../ai/providers.js';
import { aiGate, quotaFor } from '../ai/quota.js';
import { accessFor } from '../billing/access.js';
import { config } from '../config.js';
import { AiEstimateModel } from '../food/ai-model.js';
import { checkEstimate, EstimateSchema, screenName, tableEstimate, type Estimate, type EstimateModel } from '../food/estimate.js';

/** Swappable so tests can run the AI path without a real model or key. */
export const foodAi: { model: EstimateModel; keyed: () => boolean; proOnly: () => boolean } = {
  model: new AiEstimateModel(),
  keyed: () => aiConfigured('food'),
  proOnly: () => config.FOOD_ESTIMATE_PRO,
};

export const foodRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  /**
   * Estimate protein and calories from a meal's name. The table answers common foods for everyone, free.
   * Anything else goes to the model within a daily limit; with FOOD_ESTIMATE_PRO on, only trial and Pro.
   */
  app.post('/food/estimate', { config: { rateLimit: { max: 12, timeWindow: '1 minute' } } }, async (req) => {
    const { name } = EstimateSchema.parse(req.body);
    const table = tableEstimate(name);
    if (table) return { estimate: table };
    if (screenName(name)) return { estimate: null, reason: 'unknown' };

    const userId = req.user.sub;
    const access = await accessFor(userId);
    let quota = await quotaFor(userId, access, 'food');
    const gate = await aiGate({ job: 'food', access: foodAi.proOnly() ? access : undefined, quota, keyed: foodAi.keyed() });
    if (!gate.ok) return { estimate: null, reason: gate.reason, quota };
    let estimate: Estimate | null = null;
    try {
      estimate = checkEstimate(await foodAi.model.draft(name, userId));
    } catch {
      return { estimate: null, reason: 'error' };
    }
    quota = await quotaFor(userId, access, 'food');
    return estimate ? { estimate, quota } : { estimate: null, reason: 'unknown', quota };
  });
};
