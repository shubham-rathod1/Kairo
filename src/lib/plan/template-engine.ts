// Mirror of kairo-api/src/plans. Lets the app build a plan offline; keep the two in step.
import type { Plan, PlanEngine, Profile, Quest } from './types';

const SPLITS: Record<Profile['trainingLevel'], string[]> = {
  none: ['Full body A', 'Walk 30 min', 'Full body B'],
  beginner: ['Full body A', 'Full body B', 'Full body A'],
  intermediate: ['Upper', 'Lower', 'Rest', 'Upper', 'Lower'],
  advanced: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs'],
};

const DIET_NOTES: Record<Profile['diet'], string[]> = {
  any: ['Build each plate around a protein source.'],
  vegetarian: ['Paneer, dal, curd, soya and milk cover protein.'],
  vegan: ['Tofu, tempeh, soya chunks, lentils and chickpeas cover protein. Watch B12.'],
  eggetarian: ['Eggs plus dal and curd make protein easy.'],
  jain: ['No root vegetables: lean on paneer, curd, moong, soya and nuts.'],
  halal: ['Halal chicken, fish, eggs and lentils.'],
  kosher: ['Kosher fish, poultry, eggs and legumes.'],
  keto: ['Keep carbs under ~30 g; eggs, fish, paneer, nuts, greens.'],
  pescatarian: ['Fish 3-4 times a week, plus eggs and legumes.'],
};

function savePct(income: number): number {
  if (income <= 0) return 0;
  if (income < 30000) return 10;
  if (income < 100000) return 20;
  return 30;
}

export class TemplatePlanEngine implements PlanEngine {
  readonly name = 'template';

  async generate(p: Profile): Promise<Plan> {
    const split = SPLITS[p.trainingLevel];
    const pct = savePct(p.monthlyIncome);

    const quests: Quest[] = [
      { title: 'Wake up at the same time', stat: 'discipline', cadence: 'daily', xp: 10 },
      { title: `Training: ${split[0]}`, stat: 'strength', cadence: 'daily', xp: 25 },
      { title: 'Hit your protein target', stat: 'vitality', cadence: 'daily', xp: 15 },
      { title: 'Log every expense', stat: 'wealth', cadence: 'daily', xp: 10 },
      { title: 'Read or learn for 20 minutes', stat: 'intellect', cadence: 'daily', xp: 15 },
      { title: 'Reach out to one person', stat: 'charisma', cadence: 'weekly', xp: 20 },
      ...p.wantedHabits.map<Quest>((h) => ({ title: h, stat: 'discipline', cadence: 'daily', xp: 15 })),
    ];

    return {
      summary: `${split.length} training days a week, ${pct}% of income saved, and ${p.dreams.length === 1 ? 'one dream' : `${p.dreams.length} dreams`} mapped into milestones.`,
      quests,
      training: { daysPerWeek: split.length, split },
      diet: {
        style: p.diet,
        dailyProteinG: p.weightKg ? Math.round(p.weightKg * 1.6) : null,
        notes: DIET_NOTES[p.diet],
      },
      money: {
        saveTargetPct: pct,
        monthlySaveTarget: Math.round((p.monthlyIncome * pct) / 100),
        steps: ['Build a 3-month emergency fund first.', 'Automate the saving on payday.', 'Review spending every Sunday.'],
      },
      dreams: p.dreams.map((dream) => ({
        dream,
        milestones: ['Define what done looks like', 'First small win this week', '30-day checkpoint', '90-day checkpoint'],
      })),
    };
  }
}
