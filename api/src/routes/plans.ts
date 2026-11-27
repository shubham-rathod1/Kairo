import { and, desc, eq, gte, like } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';

import { monthSpendUsd } from '../ai/usage.js';
import { accessFor, hasAi } from '../billing/access.js';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { plans, profiles } from '../db/schema.js';
import { getPlanEngine } from '../plans/index.js';
import { ProfileSchema } from '../plans/types.js';

export const planRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  app.get('/profile', async (req) => {
    const row = await db.query.profiles.findFirst({ where: eq(profiles.userId, req.user.sub) });
    return { profile: row?.data ?? null };
  });

  /** Save intake answers and generate a fresh plan from them. */
  app.post('/plans', async (req) => {
    const profile = ProfileSchema.parse(req.body);
    const userId = req.user.sub;
    await db
      .insert(profiles)
      .values({ userId, data: profile })
      .onConflictDoUpdate({ target: profiles.userId, set: { data: profile, updatedAt: new Date() } });

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentAi = await db
      .select({ id: plans.id })
      .from(plans)
      .where(and(eq(plans.userId, userId), gte(plans.createdAt, since), like(plans.engine, 'llm%')));

    const overBudget = (await monthSpendUsd()) >= config.AI_MONTHLY_BUDGET_USD;
    // AI plans are part of the trial and Pro; after that, the free template plan.
    const allowed = hasAi(await accessFor(userId));
    const engine = getPlanEngine({ aiPlansToday: allowed ? recentAi.length : Number.POSITIVE_INFINITY, overBudget, log: req.log });
    const plan = await engine.generate(profile, { userId });
    const source = plan.source ?? engine.name;
    // Count every AI attempt (even rejected ones) toward the cap, since each one cost a model call.
    const stored = engine.name === 'llm' && source !== 'llm' ? `llm:${source}` : source;
    const [row] = await db.insert(plans).values({ userId, engine: stored, data: { ...plan, source } }).returning();
    return { id: row!.id, engine: source, plan: { ...plan, source } };
  });

  app.get('/plans/latest', async (req) => {
    const row = await db.query.plans.findFirst({
      where: eq(plans.userId, req.user.sub),
      orderBy: desc(plans.createdAt),
    });
    return { plan: row?.data ?? null };
  });
};
