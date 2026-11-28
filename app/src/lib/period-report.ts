/**
 * Week and month reports, computed on the phone from local data. Pure and import-free (types only)
 * so it runs under `node --test` (see test/period-report.test.ts).
 */

export type PeriodInput = {
  /** Day keys (YYYY-MM-DD) in the period, oldest first, ending today. */
  days: string[];
  /** Daily quests as they stand now (id and XP). */
  quests: { id: string; xp: number }[];
  /** day key -> completed daily quest ids (the game's `done` map). */
  done: Record<string, string[]>;
  activeDays: string[];
  workouts: { day: string }[];
  /** Planned training days per week. */
  trainingPerWeek: number;
  meals: { day: string; proteinG: number; calories: number }[];
  proteinTarget: number | null;
  txns: { day: string; type: 'expense' | 'income'; amount: number; category: string }[];
  /** The spending budget for this period (already scaled to its length). */
  budget: number;
  journal: { day: string; mood: number | null }[];
};

export type PeriodReport = {
  perDay: { day: string; xp: number; cleared: number }[];
  totalXp: number;
  questsCleared: number;
  activeDays: number;
  bestStreak: number;
  workouts: number;
  workoutTarget: number;
  avgProtein: number | null;
  proteinDaysHit: number;
  avgCalories: number | null;
  spent: number;
  budget: number;
  byCategory: { name: string; total: number }[];
  mood: { day: string; mood: number }[];
  avgMood: number | null;
  bestDay: { day: string; xp: number } | null;
};

/** The last n day keys ending at `today` (inclusive), oldest first. */
export function lastDays(today: string, n: number): string[] {
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(y, m - 1, d - i);
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`);
  }
  return out;
}

/** Day keys from the 1st of today's month to today. */
export function monthToDate(today: string): string[] {
  return lastDays(today, Number(today.slice(8, 10)));
}

export function periodReport(p: PeriodInput): PeriodReport {
  const inRange = new Set(p.days);
  const xpOf = new Map(p.quests.map((q) => [q.id, q.xp]));
  const perDay = p.days.map((day) => {
    const ids = p.done[day] ?? [];
    return { day, xp: ids.reduce((n, id) => n + (xpOf.get(id) ?? 0), 0), cleared: ids.length };
  });

  // Longest run of active days inside the period.
  let bestStreak = 0;
  let run = 0;
  const active = new Set(p.activeDays);
  for (const day of p.days) {
    run = active.has(day) ? run + 1 : 0;
    bestStreak = Math.max(bestStreak, run);
  }

  const meals = p.meals.filter((m) => inRange.has(m.day));
  const mealDays = new Map<string, { protein: number; calories: number }>();
  for (const m of meals) {
    const cur = mealDays.get(m.day) ?? { protein: 0, calories: 0 };
    mealDays.set(m.day, { protein: cur.protein + m.proteinG, calories: cur.calories + m.calories });
  }
  const daysLogged = [...mealDays.values()];
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

  const expenses = p.txns.filter((t) => t.type === 'expense' && inRange.has(t.day));
  const cats = new Map<string, number>();
  for (const t of expenses) cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount);

  const mood = p.journal.filter((j) => inRange.has(j.day) && j.mood).map((j) => ({ day: j.day, mood: j.mood as number })).sort((a, b) => (a.day < b.day ? -1 : 1));
  const best = perDay.reduce<{ day: string; xp: number } | null>((b, d) => (d.xp > 0 && (!b || d.xp > b.xp) ? { day: d.day, xp: d.xp } : b), null);

  return {
    perDay,
    totalXp: perDay.reduce((n, d) => n + d.xp, 0),
    questsCleared: perDay.reduce((n, d) => n + d.cleared, 0),
    activeDays: p.days.filter((d) => active.has(d)).length,
    bestStreak,
    workouts: p.workouts.filter((w) => inRange.has(w.day)).length,
    workoutTarget: Math.round((p.trainingPerWeek * p.days.length) / 7),
    avgProtein: avg(daysLogged.map((d) => d.protein)),
    proteinDaysHit: p.proteinTarget ? daysLogged.filter((d) => d.protein >= (p.proteinTarget as number)).length : 0,
    avgCalories: avg(daysLogged.map((d) => d.calories)),
    spent: expenses.reduce((n, t) => n + t.amount, 0),
    budget: Math.round(p.budget),
    byCategory: [...cats.entries()].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total),
    mood,
    avgMood: mood.length ? Math.round((mood.reduce((n, x) => n + x.mood, 0) / mood.length) * 10) / 10 : null,
    bestDay: best,
  };
}
