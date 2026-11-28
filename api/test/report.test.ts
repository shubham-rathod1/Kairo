import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { recordUsage } from '../src/ai/usage.js';
import { buildApp } from '../src/app.js';
import { db, pool } from '../src/db/client.js';
import { users } from '../src/db/schema.js';
import type { ReportModel } from '../src/report/daily.js';
import { reportAi } from '../src/routes/report.js';

let app: FastifyInstance;
let token: string;
let userId: string;
const realAi = { ...reportAi };

const fake: ReportModel & { calls: number } = {
  calls: 0,
  async draft(_d, _f, _focus, uid) {
    this.calls++;
    await recordUsage({ userId: uid, job: 'report', model: 'fake', usage: { input_tokens: 300, output_tokens: 100 }, outcome: 'ok', price: { in: 0, out: 0 } });
    return { feedback: ['You cleared 5 of 7 quests.', 'Water was on point.', 'Training slipped today.'], focus: 'Log your Upper session early.' };
  },
};

const body = {
  day: '2026-11-28',
  currency: 'INR',
  quests: { done: 5, total: 7, xp: 80 },
  streak: 4,
  training: { planned: true, done: false, day: 'Upper' },
  protein: { grams: 90, target: 115 },
  calories: 1800,
  water: { glasses: 8, target: 8 },
  money: { spent: 400, dailyLimit: 600 },
  mood: 4,
};
const ask = (payload: unknown = body) => app.inject({ method: 'POST', url: '/v1/report/daily', headers: { authorization: `Bearer ${token}` }, payload: payload as object });

beforeAll(async () => {
  app = await buildApp();
  const res = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email: `report-${randomUUID()}@kairo.test`, password: 'correct-horse-9' } });
  token = res.json().accessToken;
  userId = res.json().user.id;
  reportAi.model = fake;
  reportAi.keyed = () => true;
});

afterAll(async () => {
  Object.assign(reportAi, realAi);
  await app.close();
  await pool.end();
});

describe('POST /v1/report/daily', () => {
  it('writes the AI feedback during the trial, numbers from the rules', async () => {
    const res = await ask();
    expect(res.statusCode).toBe(200);
    const { report, tier, quota } = res.json();
    expect(tier).toBe('trial');
    expect(report.source).toBe('ai');
    expect(report.score).toBe(50);
    expect(report.facts).toHaveLength(6);
    expect(quota.used).toBe(1);
  });

  it('stops at the daily quota and returns the rule report', async () => {
    await ask();
    await ask();
    const { report, quota } = (await ask()).json();
    expect(quota.remaining).toBe(0);
    expect(report).toMatchObject({ source: 'rules', reason: 'quota' });
  });

  it('gives free users the rule report without calling the model', async () => {
    await db.update(users).set({ createdAt: new Date(Date.now() - 8 * 86_400_000) }).where(eq(users.id, userId));
    const before = fake.calls;
    const { report, tier } = (await ask()).json();
    expect(tier).toBe('free');
    expect(report).toMatchObject({ source: 'rules', reason: 'subscription' });
    expect(report.focus).toBe("Log tomorrow's Upper session.");
    expect(fake.calls).toBe(before);
  });

  it('rejects bad input', async () => {
    expect((await ask({ ...body, mood: 9 })).statusCode).toBe(400);
  });
});
