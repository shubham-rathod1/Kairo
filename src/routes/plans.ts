import { desc, eq } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';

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

    const engine = getPlanEngine();
    const plan = await engine.generate(profile);
    const [row] = await db.insert(plans).values({ userId, engine: engine.name, data: plan }).returning();
    return { id: row!.id, engine: engine.name, plan };
  });

  app.get('/plans/latest', async (req) => {
    const row = await db.query.plans.findFirst({
      where: eq(plans.userId, req.user.sub),
      orderBy: desc(plans.createdAt),
    });
    return { plan: row?.data ?? null };
  });
};
