import { describe, expect, it } from 'vitest';

import { buildMoneyInsight, factsOf, ruleInsight, type MoneyModel, type Spending } from './insight.js';

const s: Spending = {
  month: '2026-11',
  currency: 'INR',
  income: 50000,
  saveTarget: 10000,
  dayOfMonth: 10,
  daysInMonth: 30,
  categories: [
    { name: 'Food', total: 9000, count: 20 },
    { name: 'Shopping', total: 4000, count: 3 },
    { name: 'Transport', total: 2000, count: 10 },
  ],
};

const model = (draft: unknown): MoneyModel => ({ draft: async () => draft as never });

describe('money insight', () => {
  it('works out the numbers by rules', () => {
    const f = factsOf(s);
    expect(f).toMatchObject({ spent: 15000, budget: 40000, projected: 45000, onTrack: false, savedSoFar: 35000 });
    expect(f.top[0]).toEqual({ name: 'Food', total: 9000, sharePct: 60 });
  });

  it('gives a useful free read without any AI', () => {
    const r = ruleInsight(s, factsOf(s));
    expect(r.source).toBe('rules');
    expect(r.headline).toContain('over your');
    expect(r.tips).toHaveLength(3);
    expect(r.tips[0]).toMatch(/Cook/);
  });

  it('uses the AI words when they are safe', async () => {
    const r = await buildMoneyInsight(s, model({ headline: 'Food is most of it.', observations: ['Food is 60%.'], tips: ['Pack lunch', 'Save on payday', 'A small emergency fund first'] }));
    expect(r.source).toBe('ai');
    expect(r.facts.spent).toBe(15000);
  });

  it('drops sentences with numbers the rules did not produce, keeping the rest', async () => {
    const r = await buildMoneyInsight(s, model({ headline: "You're on track, spending just 26% of your budget.", observations: ['Food is 60% of spending.', 'Shopping is 90%.'], tips: ['Pack lunch 3 days a week', 'Save ₹99,999 tomorrow', 'Move savings on payday'] }));
    expect(r.source).toBe('ai');
    expect(r.headline).toMatch(/At this pace/);
    expect(r.observations).toEqual(['Food is 60% of spending.']);
    expect(r.tips).toEqual(['Pack lunch 3 days a week', 'Move savings on payday']);
  });

  it('throws out investment picks and falls back to rules', async () => {
    const r = await buildMoneyInsight(s, model({ headline: 'Ok', observations: [], tips: ['Put it in bitcoin', 'Save', 'Spend less'] }));
    expect(r).toMatchObject({ source: 'rules', reason: 'unsafe:bitcoin' });
  });

  it('falls back on a bad shape or no reply', async () => {
    expect((await buildMoneyInsight(s, model({ headline: 1 }))).reason).toBe('shape');
    expect((await buildMoneyInsight(s, model(null))).reason).toBe('no-reply');
  });

  it('does not call the model when nothing is logged', async () => {
    let called = false;
    const r = await buildMoneyInsight({ ...s, categories: [] }, { draft: async () => ((called = true), null) });
    expect(called).toBe(false);
    expect(r.headline).toMatch(/No spending logged/);
  });
});
