/** The Edit my plan sections, in onboarding order, and the one-line summary of each answer. */
import type { Profile } from './plan/types';

export type PlanSection = 'you' | 'money' | 'body' | 'diet' | 'habits' | 'dreams';

export const PLAN_SECTIONS: { id: PlanSection; title: string }[] = [
  { id: 'you', title: 'You' },
  { id: 'money', title: 'Money' },
  { id: 'body', title: 'Body' },
  { id: 'diet', title: 'Diet' },
  { id: 'habits', title: 'Habits' },
  { id: 'dreams', title: 'Dreams' },
];

const LEVEL: Record<Profile['trainingLevel'], string> = { none: 'New to training', beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

export function sectionSummary(id: PlanSection, p: Profile, formatMoney: (n: number) => string): string {
  switch (id) {
    case 'you':
      return `${p.name} · ${p.age} · ${p.profession}`;
    case 'money':
      return `${formatMoney(p.monthlyIncome)} a month`;
    case 'body':
      return [p.heightCm ? `${p.heightCm} cm` : null, p.weightKg ? `${p.weightKg} kg` : null, LEVEL[p.trainingLevel]].filter(Boolean).join(' · ');
    case 'diet':
      return p.diet === 'any' ? 'No restrictions' : p.diet[0]!.toUpperCase() + p.diet.slice(1);
    case 'habits':
      return p.wantedHabits.length ? p.wantedHabits.join(', ') : 'None picked';
    case 'dreams':
      return p.dreams.join(' · ');
  }
}
