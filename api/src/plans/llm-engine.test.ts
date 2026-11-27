import { describe, expect, it } from 'vitest';

import { LlmPlanEngine, type AiDraft, type AiInput, type PlanModel } from './llm-engine.js';
import { ProfileSchema } from './types.js';

const profile = ProfileSchema.parse({
  name: 'Ren Kai',
  age: 24,
  profession: 'Engineer',
  monthlyIncome: 80000,
  weightKg: 70,
  trainingLevel: 'beginner',
  diet: 'jain',
  wantedHabits: ['Meditate 10 min'],
  dreams: ['Run a marathon', 'Start a company'],
});

const good: AiDraft = {
  summary: 'Ren, three focused sessions a week and steady saving will carry you a long way.',
  quests: [
    { title: 'Meditate 10 min', stat: 'discipline', cadence: 'daily', xp: 15 },
    { title: 'Walk 20 minutes after lunch', stat: 'vitality', cadence: 'daily', xp: 10 },
    { title: 'Read 15 pages', stat: 'intellect', cadence: 'daily', xp: 999 },
    { title: 'Message a friend', stat: 'charisma', cadence: 'weekly', xp: 20 },
  ],
  trainingSplit: ['Full body + easy run', 'Tempo run', 'Full body + long run'],
  dietNotes: ['Paneer, curd and moong cover most of your protein.'],
  moneySteps: ['Move savings on payday', 'Track every expense this month', 'Build a 3-month emergency fund'],
  dreams: [
    { dream: 'Run a marathon', milestones: ['Run 3 km this week', '10 km in 30 days', 'Half marathon in 90 days', 'Marathon in a year'] },
    { dream: 'Start a company', milestones: ['Write the idea down', 'Talk to 10 users', 'Ship a prototype', 'First paying customer'] },
  ],
};

class Fake implements PlanModel {
  seen: AiInput | null = null;
  constructor(private reply: AiDraft | null | Error) {}
  async draft(input: AiInput) {
    this.seen = input;
    if (this.reply instanceof Error) throw this.reply;
    return this.reply;
  }
}

describe('LlmPlanEngine', () => {
  it('replaces money milestones the saving plan cannot reach', async () => {
    const plan = await new LlmPlanEngine(new Fake(good)).generate(profile);
    const monthly = plan.money.monthlySaveTarget;
    const over = { ...good, dreams: [good.dreams[0]!, { dream: 'Start a company', milestones: ['Open a savings pot', `Save ₹${monthly}`, 'Ship a prototype', `1 year: ₹${monthly * 20} saved`] }] };
    const fixed = await new LlmPlanEngine(new Fake(over)).generate(profile);
    expect(fixed.dreams[1]!.milestones).not.toContain(`1 year: ₹${monthly * 20} saved`);
    const fine = { ...good, dreams: [good.dreams[0]!, { dream: 'Start a company', milestones: ['Open a savings pot', `Save ₹${monthly}`, 'Ship a prototype', `1 year: ₹${monthly * 12} saved`] }] };
    expect((await new LlmPlanEngine(new Fake(fine)).generate(profile)).dreams[1]!.milestones[3]).toBe(`1 year: ₹${monthly * 12} saved`);
  });

  it('uses the AI words but keeps rule-based numbers', async () => {
    const fake = new Fake(good);
    const plan = await new LlmPlanEngine(fake).generate(profile);
    expect(plan.source).toBe('llm');
    expect(plan.diet.dailyProteinG).toBe(112);
    expect(plan.money.saveTargetPct).toBe(20);
    expect(plan.money.monthlySaveTarget).toBe(16000);
    expect(plan.training.split).toEqual(good.trainingSplit);
    expect(plan.quests.find((q) => q.title === 'Read 15 pages')?.xp).toBe(30); // clamped
    expect(plan.dreams.map((d) => d.dream)).toEqual(profile.dreams);
  });

  it('sends only a trimmed profile', async () => {
    const fake = new Fake(good);
    await new LlmPlanEngine(fake).generate(profile);
    expect(fake.seen).toMatchObject({ firstName: 'Ren', ageBand: '20s', incomeBand: 'INR 50k-100k per month' });
    expect(JSON.stringify(fake.seen)).not.toContain('80000');
  });

  it('allows a diet note that only rules foods out', async () => {
    const ok = { ...good, dietNotes: ['No meat, fish, eggs, onion or garlic: build meals on dal, paneer and curd.', 'Avoid potato; use sweet lauki instead.'] };
    expect((await new LlmPlanEngine(new Fake(ok)).generate(profile)).source).toBe('llm');
    const bad = { ...good, dietNotes: ['No meat, but add eggs to breakfast.'] };
    expect((await new LlmPlanEngine(new Fake(bad)).generate(profile)).source).toBe('template:diet:eggs');
  });

  it('shows the model only this user\'s diet rule', async () => {
    const fake = new Fake(good);
    await new LlmPlanEngine(fake).generate(profile);
    expect(fake.seen?.dietRule).toMatch(/^Jain/);
  });

  it('falls back when the plan breaks the diet', async () => {
    const bad = { ...good, dietNotes: ['Add garlic and onion to your dal.'] };
    const plan = await new LlmPlanEngine(new Fake(bad)).generate(profile);
    expect(plan.source).toBe('template:diet:garlic');
  });

  it('falls back on unsafe advice', async () => {
    const bad = { ...good, moneySteps: ['Put savings into crypto', 'Track spending'] };
    expect((await new LlmPlanEngine(new Fake(bad)).generate(profile)).source).toBe('template:unsafe:crypto');
  });

  it('falls back on timeout, empty reply and bad shape', async () => {
    expect((await new LlmPlanEngine(new Fake(new Error('Request timed out (timeout)'))).generate(profile)).source).toBe('template:timeout');
    expect((await new LlmPlanEngine(new Fake(null)).generate(profile)).source).toBe('template:no-reply');
    expect((await new LlmPlanEngine(new Fake({ ...good, quests: 'nope' } as never)).generate(profile)).source).toBe('template:shape');
  });

  it('keeps the template split when the AI gets the day count wrong', async () => {
    const plan = await new LlmPlanEngine(new Fake({ ...good, trainingSplit: ['One day only'] })).generate(profile);
    expect(plan.source).toBe('llm');
    expect(plan.training.split).toHaveLength(3);
    expect(plan.training.split[0]).toBe('Full body A');
  });
});
