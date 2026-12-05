import { api, ApiError } from '@/lib/api';

/**
 * The sparkle on Log meal: protein and calories from the meal's name. Common foods come from the server's
 * table; anything else from a small model call within a daily limit. Always an estimate.
 * Pro feature, shown to everyone for now: set ESTIMATE_IS_PRO (and FOOD_ESTIMATE_PRO on the server) to gate it.
 */
export const ESTIMATE_IS_PRO = false;

/** One food of a meal with several. `guessed`: the name said no amount, so this is Kairo's usual portion. */
export type EstimateItem = { name: string; portion: string; proteinG: number; calories: number; guessed: boolean };
export type MealEstimate = { proteinG: number; calories: number; portion: string; source: 'table' | 'ai'; items?: EstimateItem[] };

/** Totals for the items with each item's servings (a guessed portion the user bumped to ×2). */
export function itemTotals(items: EstimateItem[], times: number[]): { proteinG: number; calories: number } {
  return items.reduce((t, it, i) => ({ proteinG: t.proteinG + it.proteinG * (times[i] ?? 1), calories: t.calories + it.calories * (times[i] ?? 1) }), { proteinG: 0, calories: 0 });
}

/** The next amount for a guessed portion: 1, 2, 3, then half. */
export const nextTimes = (t: number) => (t === 0.5 ? 1 : t >= 3 ? 0.5 : t + 1);
export type EstimateResult = { ok: true; estimate: MealEstimate } | { ok: false; message: string };

const MESSAGES: Record<string, string> = {
  quota: "That's today's estimates. Add the numbers yourself, or try tomorrow.",
  subscription: 'Estimates for any meal are part of Kairo Pro.',
  unknown: "Couldn't estimate that one. Add the numbers yourself.",
};

export async function estimateMeal(name: string): Promise<EstimateResult> {
  try {
    const r = await api<{ estimate: MealEstimate | null; reason?: string }>('/v1/food/estimate', { method: 'POST', json: { name: name.trim().slice(0, 60) } });
    if (r.estimate) return { ok: true, estimate: r.estimate };
    return { ok: false, message: MESSAGES[r.reason ?? ''] ?? 'Estimates are resting right now. Add the numbers yourself.' };
  } catch (e) {
    return { ok: false, message: e instanceof ApiError && e.status === 429 ? 'Slow down a little, then try again.' : "Couldn't reach Kairo. Check your connection." };
  }
}
