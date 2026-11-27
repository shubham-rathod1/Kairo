import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { recordUsage } from '../src/ai/usage.js';
import { buildApp } from '../src/app.js';
import { db, pool } from '../src/db/client.js';
import { users } from '../src/db/schema.js';
import type { MoneyModel } from '../src/money/insight.js';
import { moneyAi } from '../src/routes/money.js';

let app: FastifyInstance;
let token: string;
let userId: string;
const realAi = { ...moneyAi };

const fake: MoneyModel & { calls: number } = {
  calls: 0,
  async draft(_s, _f, uid) {
    this.calls++;
    await recordUsage({ userId: uid, job: 'money', model: 'fake', usage: { input_tokens: 500, output_tokens: 200 }, outcome: 'ok', price: { in: 0, out: 0 } });
    return { headline: 'Food is most of your spending.', observations: ['Food is 60%.'], tips: ['Pack lunch 3 days a week', 'Save on payday', 'Build a small emergency fund'] };
  },
};

const body = {
  month: '2026-11',
  currency: 'INR',
  income: 50000,
  saveTarget: 10000,
  dayOfMonth: 10,
  daysInMonth: 30,
  categories: [
    { name: 'Food', total: 9000, count: 20 },
    { name: 'Shopping', total: 6000, count: 3 },
  ],
};
const ask = () => app.inject({ method: 'POST', url: '/v1/money/insight', headers: { authorization: `Bearer ${token}` }, payload: body });

beforeAll(async () => {
  app = await buildApp();
  const res = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: { email: `m-${randomUUID()}@kairo.test`, password: 'correct-horse-1' } });
  token = res.json().accessToken;
  userId = res.json().user.id;
});
afterAll(async () => {
  Object.assign(moneyAi, realAi);
  await app.close();
  await pool.end();
});

describe('money insight route', () => {
  it('gives the free rule read when no AI key is set', async () => {
    moneyAi.keyed = () => false;
    const r = (await ask()).json();
    expect(r.insight).toMatchObject({ source: 'rules', reason: 'no-key', facts: { spent: 15000, projected: 45000 } });
  });

  it('uses the AI during the trial, 3 a day, then the rule read', async () => {
    moneyAi.keyed = () => true;
    moneyAi.model = fake;
    for (let i = 0; i < 3; i++) expect((await ask()).json().insight.source).toBe('ai');
    const r = (await ask()).json();
    expect(r.insight).toMatchObject({ source: 'rules', reason: 'quota' });
    expect(fake.calls).toBe(3);
  });

  it('after the trial, the free rule read only', async () => {
    await db.update(users).set({ createdAt: new Date(Date.now() - 8 * 86_400_000) }).where(eq(users.id, userId));
    const r = (await ask()).json();
    expect(r.insight).toMatchObject({ source: 'rules', reason: 'subscription' });
    expect(r.tier).toBe('free');
  });

  it('rejects bad input', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/money/insight', headers: { authorization: `Bearer ${token}` }, payload: { ...body, dayOfMonth: 0 } });
    expect(res.statusCode).toBe(400);
  });
});
