// Mirror of kairo-api/src/plans. Lets the app build a plan offline; keep the two in step.
import { z } from 'zod';

export const DIETS = ['any', 'vegetarian', 'vegan', 'eggetarian', 'jain', 'halal', 'kosher', 'keto', 'pescatarian'] as const;

export const ProfileSchema = z.object({
  name: z.string().min(1),
  age: z.number().int().min(13).max(100),
  profession: z.string().min(1),
  monthlyIncome: z.number().nonnegative(),
  currency: z.string().length(3).default('INR'),
  heightCm: z.number().positive().optional(),
  weightKg: z.number().positive().optional(),
  trainingLevel: z.enum(['none', 'beginner', 'intermediate', 'advanced']).default('beginner'),
  diet: z.enum(DIETS).default('any'),
  currentHabits: z.array(z.string()).default([]),
  wantedHabits: z.array(z.string()).default([]),
  dreams: z.array(z.string()).min(1),
});
export type Profile = z.infer<typeof ProfileSchema>;

export type Stat = 'strength' | 'discipline' | 'vitality' | 'wealth' | 'intellect' | 'charisma';

export interface Quest {
  title: string;
  stat: Stat;
  cadence: 'daily' | 'weekly';
  xp: number;
}

export interface Plan {
  /** Which engine wrote this plan: 'template', 'llm', or 'template:<why the AI was not used>'. */
  source?: string;
  summary: string;
  quests: Quest[];
  training: { daysPerWeek: number; split: string[] };
  diet: { style: string; dailyProteinG: number | null; notes: string[] };
  money: { saveTargetPct: number; monthlySaveTarget: number; steps: string[] };
  dreams: { dream: string; milestones: string[] }[];
}

/**
 * Every plan engine implements this. Template is free and deterministic;
 * an LLM engine (cheap model) can be swapped in via PLAN_ENGINE without touching routes or the app.
 */
export interface PlanEngine {
  readonly name: string;
  generate(profile: Profile): Promise<Plan>;
}
