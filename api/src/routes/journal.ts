import { and, desc, eq, lt } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { isExplicit } from '../ai/explicit.js';
import { aiConfigured } from '../ai/providers.js';
import { aiGate, quotaFor } from '../ai/quota.js';
import { accessFor } from '../billing/access.js';
import { config } from '../config.js';
import { db } from '../db/client.js';
import { journalEntries, plans, profiles } from '../db/schema.js';
import { ClaudeJournalModel } from '../journal/claude-model.js';
import { open, seal } from '../journal/crypto.js';
import { buildInsight, mentionsCrisis, SUPPORT, type Insight, type JournalContext, type JournalModel } from '../journal/insight.js';
import type { Plan, Profile } from '../plans/types.js';

/** Swappable so tests can run the AI path without a real model or key. */
export const journalAi: { model: JournalModel; keyed: () => boolean } = {
  model: new ClaudeJournalModel(),
  keyed: () => aiConfigured('journal'),
};

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'day must be YYYY-MM-DD');

const EntryBody = z.object({
  id: z.string().min(1).max(64),
  day: Day,
  text: z.string().trim().min(1, 'Say or type something first').max(5000),
  source: z.enum(['voice', 'typed']).default('typed'),
  /** false = just save it, don't spend an insight. */
  insight: z.boolean().default(true),
});

type Row = typeof journalEntries.$inferSelect;

function toEntry(r: Row) {
  let insight: Insight | null = null;
  if (r.insightEnc) {
    try {
      insight = JSON.parse(open(r.insightEnc)) as Insight;
    } catch {
      insight = null;
    }
  }
  return { id: r.id, day: r.day, source: r.source, text: open(r.textEnc), mood: r.mood, insight, createdAt: r.createdAt.getTime(), updatedAt: r.updatedAt.getTime() };
}

async function contextFor(userId: string): Promise<JournalContext> {
  const [p, plan] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, userId) }),
    db.query.plans.findFirst({ where: eq(plans.userId, userId), orderBy: desc(plans.createdAt) }),
  ]);
  const profile = p?.data as Partial<Profile> | undefined;
  return {
    firstName: profile?.name?.trim().split(/\s+/)[0] ?? 'there',
    diet: profile?.diet ?? 'any',
    questTitles: ((plan?.data as Plan | undefined)?.quests ?? []).map((q) => q.title),
  };
}

export const journalRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  /**
   * Save (or edit) an entry and, when allowed, attach an AI insight. Saving always works:
   * no key, budget reached or quota used up just means the insight comes back as source "none".
   */
  app.post('/journal', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req) => {
    const body = EntryBody.parse(req.body);
    const userId = req.user.sub;
    const existing = await db.query.journalEntries.findFirst({ where: and(eq(journalEntries.userId, userId), eq(journalEntries.id, body.id)) });
    const prevText = existing ? open(existing.textEnc) : null;
    const prevInsight = existing ? toEntry(existing).insight : null;

    const access = await accessFor(userId);
    let quota = await quotaFor(userId, access, 'journal');
    let insight: Insight | null = prevText === body.text ? prevInsight : null;
    const needsNew = body.insight && (!insight || insight.source === 'none');

    if (needsNew) {
      if (mentionsCrisis(body.text)) {
        insight = SUPPORT;
      } else if (isExplicit(body.text)) {
        // Saved as written, but no AI read-back, and no insight spent on it.
        insight = { source: 'none', reason: 'explicit:input' };
      } else {
        const gate = await aiGate({ job: 'journal', access, quota, enabled: config.AI_JOURNAL === 'on', keyed: journalAi.keyed() });
        insight = gate.ok
          ? await buildInsight(body.text, await contextFor(userId), journalAi.model, userId)
          : { source: 'none', reason: gate.reason };
        if (gate.ok) {
          quota = await quotaFor(userId, access, 'journal');
          if (insight.source === 'none') req.log.warn({ reason: insight.reason }, 'journal insight fell back');
        }
      }
    }

    const values = {
      day: body.day,
      source: body.source,
      textEnc: seal(body.text),
      insightEnc: insight ? seal(JSON.stringify(insight)) : null,
      mood: insight?.source === 'ai' ? (insight.mood ?? null) : (existing?.mood ?? null),
      updatedAt: new Date(),
    };
    const [row] = await db
      .insert(journalEntries)
      .values({ userId, id: body.id, ...values })
      .onConflictDoUpdate({ target: [journalEntries.userId, journalEntries.id], set: values })
      .returning();
    return { entry: toEntry(row!), quota, tier: access.tier, access };
  });

  /** Newest first. Page with ?before=<day of the last entry you have>. */
  app.get('/journal', async (req) => {
    const q = z.object({ before: Day.optional(), limit: z.coerce.number().int().min(1).max(100).default(30) }).parse(req.query);
    const rows = await db
      .select()
      .from(journalEntries)
      .where(and(eq(journalEntries.userId, req.user.sub), q.before ? lt(journalEntries.day, q.before) : undefined))
      .orderBy(desc(journalEntries.day), desc(journalEntries.createdAt))
      .limit(q.limit);
    return { entries: rows.map(toEntry) };
  });

  app.delete('/journal/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string().min(1).max(64) }).parse(req.params);
    await db.delete(journalEntries).where(and(eq(journalEntries.userId, req.user.sub), eq(journalEntries.id, id)));
    return reply.code(204).send();
  });

  /** What AI this user has left, for the app to show "2 insights left this week" or a Pro prompt. */
  app.get('/ai/usage', async (req) => {
    const userId = req.user.sub;
    const access = await accessFor(userId);
    const [journal, coach] = await Promise.all([quotaFor(userId, access, 'journal'), quotaFor(userId, access, 'coach')]);
    const gate = await aiGate({ job: 'journal', access, enabled: config.AI_JOURNAL === 'on', keyed: journalAi.keyed() });
    return { tier: access.tier, access, available: gate.ok, reason: gate.ok ? undefined : gate.reason, quotas: { journal, coach } };
  });
};
