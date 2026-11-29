/**
 * Rise of the Hunter: the theme's rules. Rank titles for each tier, the streak flame that burns low
 * when a day is missed, and the weekly Gate, a boss whose HP is the week's XP target.
 * Pure and import-free so it runs under `node --test` (see test/hunt.test.ts).
 */

export type TierId = 'ember' | 'iron' | 'steel' | 'storm' | 'apex' | 'mythic';

/** What each tier calls the user, and the line shown when they reach it. */
export const RANKS: Record<TierId, { title: string; creed: string }> = {
  ember: { title: 'Ember Hunter', creed: 'Every hunter starts as a spark. Feed it every day.' },
  iron: { title: 'Iron Hunter', creed: 'The spark held. You are getting hard to break.' },
  steel: { title: 'Steel Hunter', creed: 'Tempered by repetition. Sharper every week.' },
  storm: { title: 'Storm Hunter', creed: 'You move with force now. People notice.' },
  apex: { title: 'Apex Hunter', creed: 'Few climb this high. Hold the standard.' },
  mythic: { title: 'Mythic Hunter', creed: 'A legend in the making. Keep writing it.' },
};

export const rankTitle = (tierId: string) => RANKS[tierId as TierId]?.title ?? 'Hunter';
export const rankCreed = (tierId: string) => RANKS[tierId as TierId]?.creed ?? '';

/** YYYY-MM-DD shifted by whole days, in local time. */
export function shiftDay(day: string, by: number): string {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + by);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dd}`;
}

// ---- The flame (streak) ----

/** blazing: lit today on a 7+ day run. lit: lit today. embers: lit yesterday, not yet today. cold: out. */
export type FlameState = 'blazing' | 'lit' | 'embers' | 'cold';

export type Flame = {
  state: FlameState;
  /** Days in the current run (still counts while embers). */
  days: number;
  /** 0..1, how big and bright the flame draws. */
  heat: number;
  label: string;
  hint: string;
};

export function flameOf(activeDays: string[], today: string): Flame {
  const set = new Set(activeDays);
  const litToday = set.has(today);
  let d = litToday ? today : shiftDay(today, -1);
  let days = 0;
  while (set.has(d)) {
    days += 1;
    d = shiftDay(d, -1);
  }
  if (litToday) {
    const heat = Math.min(1, 0.55 + days / 30);
    if (days >= 7) return { state: 'blazing', days, heat, label: `${days} day flame`, hint: 'Blazing. Keep feeding it.' };
    return { state: 'lit', days, heat, label: `${days} day flame`, hint: 'Fed for today. Come back tomorrow.' };
  }
  if (days > 0) return { state: 'embers', days, heat: 0.3, label: `${days} day flame`, hint: 'Burning low. Clear one quest to save it.' };
  if (!activeDays.length) return { state: 'cold', days: 0, heat: 0, label: 'Light your flame', hint: 'Clear your first quest to light it.' };
  return { state: 'cold', days: 0, heat: 0, label: 'Flame is out', hint: 'Clear one quest to light it again.' };
}

// ---- The weekly Gate ----

/** Original gate names, one per week, picked from the week key so every phone shows the same one. */
export const GATE_NAMES = [
  'The Ashen Gate',
  'The Hollow Spire',
  'Gate of Iron Rain',
  'The Drowned Keep',
  'The Silent Maw',
  'The Frost Warden',
  'The Ember Wyrm',
  'The Glass Labyrinth',
  'Gate of a Thousand Steps',
  'The Sunken Throne',
  'The Thorn Bastion',
  'The Storm Altar',
] as const;

export function gateName(week: string): string {
  let h = 0;
  for (const ch of week) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GATE_NAMES[h % GATE_NAMES.length]!;
}

export type GateInput = {
  /** Week key, `w` + the Monday (as weekKey in progress.ts). */
  week: string;
  /** Today's day key. */
  today: string;
  daily: { id: string; xp: number }[];
  weekly: { id: string; xp: number }[];
  /** The game's done map: day or week key -> completed quest ids. */
  done: Record<string, string[]>;
};

export type Gate = {
  name: string;
  /** XP the gate takes to break: five full days of daily quests plus every weekly quest. */
  hp: number;
  /** XP earned this week. */
  dealt: number;
  /** HP still standing. */
  left: number;
  /** 0..1 broken. */
  progress: number;
  cleared: boolean;
  /** Days left including today; 0 once the week is over. */
  daysLeft: number;
  /** The week has ended. */
  over: boolean;
};

/** Days a week the gate expects: five strong days, two days of slack. */
export const GATE_DAYS = 5;
const MIN_HP = 200;

export function weekDays(week: string): string[] {
  const monday = week.slice(1);
  return Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
}

export function gateOf({ week, today, daily, weekly, done }: GateInput): Gate {
  const days = weekDays(week);
  const sum = (l: { xp: number }[]) => l.reduce((n, q) => n + q.xp, 0);
  const hp = Math.max(MIN_HP, Math.round((sum(daily) * GATE_DAYS + sum(weekly)) / 50) * 50);
  const dailyXp = new Map(daily.map((q) => [q.id, q.xp]));
  const weeklyXp = new Map(weekly.map((q) => [q.id, q.xp]));
  let dealt = 0;
  for (const d of days) {
    if (d > today) break;
    for (const id of done[d] ?? []) dealt += dailyXp.get(id) ?? 0;
  }
  for (const id of done[week] ?? []) dealt += weeklyXp.get(id) ?? 0;
  const over = today > days[6]!;
  const idx = days.indexOf(today);
  const daysLeft = over ? 0 : idx < 0 ? 7 : 7 - idx;
  return { name: gateName(week), hp, dealt, left: Math.max(0, hp - dealt), progress: Math.min(1, dealt / hp), cleared: dealt >= hp, daysLeft, over };
}

/** One line on the gate, for cards and the weekly report. */
export function gateLine(g: Gate): string {
  if (g.cleared) return g.over ? 'Cleared. The gate fell.' : g.daysLeft > 1 ? `Cleared with ${g.daysLeft - 1} day${g.daysLeft === 2 ? '' : 's'} to spare.` : 'Cleared on the last day.';
  if (g.over) return `Escaped at ${Math.round(g.progress * 100)}%. A new gate opened.`;
  if (g.dealt === 0) return `${g.hp.toLocaleString()} HP. Every quest you clear hits it.`;
  return `${g.left.toLocaleString()} HP left · ${g.daysLeft} day${g.daysLeft === 1 ? '' : 's'} to break it`;
}
