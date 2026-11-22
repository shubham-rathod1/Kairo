/**
 * Progression: every completed quest (habit, workout, meal log, money goal)
 * earns XP. XP rolls up into a level, and levels into an original tier ladder.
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

/** XP needed to go from `level` to `level + 1`. Gentle curve early, steeper later. */
export function xpForNextLevel(level: number): number {
  return Math.round(100 * Math.pow(level, 1.35));
}

export function levelFromXp(totalXp: number): { level: number; intoLevel: number; needed: number } {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  while (remaining >= xpForNextLevel(level)) {
    remaining -= xpForNextLevel(level);
    level += 1;
  }
  return { level, intoLevel: remaining, needed: xpForNextLevel(level) };
}

export function tierForLevel(level: number): Tier {
  return [...TIERS].reverse().find((t) => level >= t.minLevel) ?? TIERS[0];
}

/** The six stats the app grows. Each quest feeds one or more. */
export const STATS = ['strength', 'discipline', 'vitality', 'wealth', 'intellect', 'charisma'] as const;
export type Stat = (typeof STATS)[number];
