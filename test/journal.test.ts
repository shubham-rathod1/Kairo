import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { recordUsage, resetSpendCache } from '../src/ai/usage.js';
import { buildApp } from '../src/app.js';
import { db, pool } from '../src/db/client.js';
import { aiUsage, journalEntries, users } from '../src/db/schema.js';
import type { InsightDraft, JournalModel } from '../src/journal/insight.js';
import { journalAi } from '../src/routes/journal.js';

let app: FastifyInstance;
let token: string;
let userId: string;
const realAi = { ...journalAi };

const draft: InsightDraft = {
  needsSupport: false,
  summary: 'A steady day: you trained and kept spending low.',
  mood: 4,
  tags: ['training', 'money'],
  wins: ['Trained'],
  struggles: [],
  nudge: 'Lay out gym clothes tonight.',
  quests: [{ title: 'Lay out gym clothes', stat: 'discipline', xp: 10 }],
};

/** Behaves like the real model: one ledger row per call. */
const fakeModel: JournalModel & { calls: number } = {
  calls: 0,
  async draft(_text, _ctx, uid) {
    this.calls++;
    await recordUsage({ userId: uid, job: 'journal', model: 'fake', usage: { input_tokens: 2000, output_tokens: 600 }, outcome: 'ok' });
    return draft;
  },
};

const auth = () => ({ authorization: `Bearer ${token}` });
const save = (body: object) => app.inject({ method: 'POST', url: '/v1/journal', headers: auth(), payload: body });
const entry = (text: string, extra: object = {}) => ({ id: randomUUID(), day: '2026-11-25', text, source: 'voice', ...extra });

beforeAll(async () => {
  app = await buildApp();
  const res = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email: `j-${randomUUID()}@kairo.test`, password: 'correct-horse-1' } });
  token = res.json().accessToken;
  userId = res.json().user.id;
});
afterAll(async () => {
  Object.assign(journalAi, realAi);
  await app.close();
  await pool.end();
});

describe('journal', () => {
  it('saves without AI when there is no key, and stores the text encrypted', async () => {
    journalAi.keyed = () => false;
    const res = await save(entry('Trained legs, ate at home, slept late.'));
    expect(res.statusCode).toBe(200);
    const { entry: e } = res.json();
    expect(e.text).toBe('Trained legs, ate at home, slept late.');
    expect(e.insight).toEqual({ source: 'none', reason: 'no-key' });
    const raw = await db.query.journalEntries.findFirst({ where: eq(journalEntries.id, e.id) });
    expect(raw!.textEnc).not.toContain('Trained');
  });

  it('adds an AI insight within the free quota, then stops at the limit', async () => {
    journalAi.keyed = () => true;
    journalAi.model = fakeModel;
    const first = (await save(entry('Good session at the gym.'))).json();
    expect(first.entry.insight.source).toBe('ai');
    expect(first.entry.mood).toBe(4);
    expect(first.quota).toMatchObject({ limit: 2, used: 1, remaining: 1 });
    await save(entry('Another day.'));
    const third = (await save(entry('And another.'))).json();
    expect(third.entry.insight).toEqual({ source: 'none', reason: 'quota' });
    expect(fakeModel.calls).toBe(2);
    const usage = (await app.inject({ url: '/v1/ai/usage', headers: auth() })).json();
    expect(usage.tier).toBe('free');
    expect(usage.quotas.journal.remaining).toBe(0);
    expect(usage.quotas.journal.resetsAt).toBeTruthy();
  });

  it('gives Pro a bigger allowance', async () => {
    await db.update(users).set({ plan: 'pro' }).where(eq(users.id, userId));
    const res = (await save(entry('Pro day.'))).json();
    expect(res.tier).toBe('pro');
    expect(res.entry.insight.source).toBe('ai');
  });

  it('does not re-run the insight when the text is unchanged', async () => {
    const e = entry('Same words twice.');
    await save(e);
    const before = fakeModel.calls;
    const again = (await save(e)).json();
    expect(again.entry.insight.source).toBe('ai');
    expect(fakeModel.calls).toBe(before);
  });

  it('shows the support card for crisis words without calling the model', async () => {
    const before = fakeModel.calls;
    const res = (await save(entry('I feel like I want to die.'))).json();
    expect(res.entry.insight).toEqual({ source: 'support' });
    expect(fakeModel.calls).toBe(before);
  });

  it('stops all AI once the monthly budget is spent', async () => {
    await recordUsage({ job: 'journal', model: 'fake', usage: { input_tokens: 0, output_tokens: 100_000_000 }, outcome: 'ok' });
    resetSpendCache();
    const res = (await save(entry('Over budget day.'))).json();
    expect(res.entry.insight).toEqual({ source: 'none', reason: 'budget' });
    await db.delete(aiUsage).where(eq(aiUsage.model, 'fake'));
    resetSpendCache();
  });

  it('lists newest first, keeps entries private, and deletes', async () => {
    const list = (await app.inject({ url: '/v1/journal?limit=50', headers: auth() })).json();
    expect(list.entries.length).toBeGreaterThanOrEqual(6);
    const other = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email: `o-${randomUUID()}@kairo.test`, password: 'correct-horse-1' } });
    const theirs = (await app.inject({ url: '/v1/journal', headers: { authorization: `Bearer ${other.json().accessToken}` } })).json();
    expect(theirs.entries).toEqual([]);
    const id = list.entries[0].id;
    expect((await app.inject({ method: 'DELETE', url: `/v1/journal/${id}`, headers: auth() })).statusCode).toBe(204);
    const after = (await app.inject({ url: '/v1/journal?limit=50', headers: auth() })).json();
    expect(after.entries.find((e: { id: string }) => e.id === id)).toBeUndefined();
  });

  it('rejects an empty entry', async () => {
    expect((await save(entry('   '))).statusCode).toBe(400);
  });
});
