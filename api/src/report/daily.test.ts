import { describe, expect, it } from 'vitest';

import { buildDailyReport, factsOf, focusOf, ruleReport, scoreOf, type Day, type ReportModel } from './daily.js';

const day: Day = {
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

const model = (draft: { feedback: string[]; focus: string } | null): ReportModel => ({ draft: async () => draft });

describe('daily report rules', () => {
  it('judges each area and scores the judged ones', () => {
    const f = factsOf(day);
    expect(f.map((x) => [x.area, x.status])).toEqual([
      ['quests', 'short'],
      ['training', 'short'],
      ['protein', 'short'],
      ['water', 'good'],
      ['money', 'good'],
      ['journal', 'good'],
    ]);
    expect(scoreOf(f)).toBe(50);
  });

  it('does not judge what is not tracked', () => {
    const f = factsOf({ ...day, protein: { grams: 40, target: null }, money: { spent: 0, dailyLimit: null }, training: { planned: false, done: false } });
    expect(f.find((x) => x.area === 'protein')?.status).toBe('none');
    expect(f.find((x) => x.area === 'money')?.status).toBe('none');
    expect(f.find((x) => x.area === 'training')?.value).toBe('Rest day');
  });

  it('focuses tomorrow on the first area that slipped, training first', () => {
    expect(focusOf(day, factsOf(day))).toBe("Log tomorrow's Upper session.");
  });

  it('gives free users a full rule-based report', () => {
    const r = ruleReport(day, 'subscription');
    expect(r).toMatchObject({ source: 'rules', reason: 'subscription', score: 50 });
    expect(r.feedback[0]).toContain('water');
    expect(r.feedback.some((x) => x.includes('4 days'))).toBe(true);
  });
});

describe('daily report with AI words', () => {
  it('uses the model feedback when its numbers come from the facts', async () => {
    const r = await buildDailyReport(day, model({ feedback: ['You cleared 5 of 7 quests and earned 80 XP.', 'Water was spot on.', 'Training slipped today.'], focus: 'Log your Upper session early.' }));
    expect(r.source).toBe('ai');
    expect(r.feedback).toHaveLength(3);
    expect(r.score).toBe(50);
  });

  it('drops sentences with made-up numbers and falls back when too few are left', async () => {
    const r = await buildDailyReport(day, model({ feedback: ['You ate 160 g of protein.', 'You spent ₹9,999 today.', 'Nice.'], focus: 'Drink more.' }));
    expect(r.source).toBe('rules');
    expect(r.reason).toBe('numbers');
  });

  it('falls back to rules when the model fails or returns nothing', async () => {
    expect((await buildDailyReport(day, model(null))).reason).toBe('no-reply');
    const throws: ReportModel = { draft: async () => { throw new Error('boom'); } };
    expect((await buildDailyReport(day, throws)).reason).toBe('error');
  });
});
