import type { IconName } from '@/components/icon';
import type { Stat } from '@/lib/plan/types';

/**
 * Progression: completed quests earn XP, XP rolls into a level, levels into an
 * original tier ladder. Each quest also feeds one of six stats.
 */
export const TIERS = [
  { id: 'ember', name: 'Ember', minLevel: 1 },
  { id: 'iron', name: 'Iron', minLevel: 10 },
  { id: 'steel', name: 'Steel', minLevel: 20 },
  { id: 'storm', name: 'Storm', minLevel: 35 },
  { id: 'apex', name: 'Apex', minLevel: 50 },
  { id: 'mythic', name: 'Mythic', minLevel: 75 },
] as const;

export type Tier = (typeof TIERS)[number];

export function xpForNextLevel(level: number): number {
  return Math.round(100 * Math.pow(level, 1.35));
}

export function levelFromXp(totalXp: number) {
  let level = 1;
  let into = Math.max(0, totalXp);
  while (into >= xpForNextLevel(level)) {
    into -= xpForNextLevel(level);
    level += 1;
  }
  const needed = xpForNextLevel(level);
  return { level, into, needed, progress: into / needed };
}

/**
 * XP went from `fromXp` to `toXp`. A level-up shows only the first time a level is reached: `seen` is
 * the highest level already celebrated, so unticking below a level and ticking past it again shows nothing.
 */
export function levelUp(seen: number, fromXp: number, toXp: number): { show: number | null; seen: number } {
  const was = Math.max(seen, levelFromXp(fromXp).level);
  const now = levelFromXp(toXp).level;
  return { show: now > was ? now : null, seen: Math.max(was, now) };
}

export function tierForLevel(level: number): Tier {
  return [...TIERS].reverse().find((t) => level >= t.minLevel) ?? TIERS[0];
}

export function nextTier(level: number): Tier | null {
  return TIERS.find((t) => t.minLevel > level) ?? null;
}

export const STAT_META: Record<Stat, { label: string; icon: IconName }> = {
  strength: { label: 'Strength', icon: 'train' },
  discipline: { label: 'Discipline', icon: 'shield' },
  vitality: { label: 'Vitality', icon: 'heart' },
  wealth: { label: 'Wealth', icon: 'wallet' },
  intellect: { label: 'Intellect', icon: 'brain' },
  charisma: { label: 'Charisma', icon: 'people' },
};

export const STATS = Object.keys(STAT_META) as Stat[];

/** Stats level faster than the main level so early effort is visible. */
export function statLevel(xp: number) {
  const per = 60;
  return { level: Math.floor(xp / per) + 1, progress: (xp % per) / per, into: xp % per, needed: per };
}

/** Local calendar day, e.g. 2026-11-22. */
export function dayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Monday of the current week, used as the period key for weekly quests. */
export function weekKey(d = new Date()): string {
  const copy = new Date(d);
  const offset = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - offset);
  return `w${dayKey(copy)}`;
}

/** Streak copy that never reads like a failure on day one. */
export function streakLabel(days: number): string {
  if (days <= 0) return 'Start a streak';
  return `${days} day streak`;
}
