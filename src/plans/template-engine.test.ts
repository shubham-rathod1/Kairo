import { describe, expect, it } from 'vitest';

import { TemplatePlanEngine } from './template-engine.js';
import { ProfileSchema } from './types.js';

describe('TemplatePlanEngine', () => {
  it('builds a plan from a profile', async () => {
    const profile = ProfileSchema.parse({
      name: 'Ren',
      age: 24,
      profession: 'Engineer',
      monthlyIncome: 80000,
      weightKg: 70,
      diet: 'jain',
      wantedHabits: ['Meditate 10 min'],
      dreams: ['Run a marathon'],
    });
    const plan = await new TemplatePlanEngine().generate(profile);
    expect(plan.money.saveTargetPct).toBe(20);
    expect(plan.money.monthlySaveTarget).toBe(16000);
    expect(plan.diet.dailyProteinG).toBe(112);
    expect(plan.quests.some((q) => q.title === 'Meditate 10 min')).toBe(true);
    expect(plan.dreams[0]?.dream).toBe('Run a marathon');
  });
});
