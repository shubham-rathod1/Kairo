import type { Stat } from '@/lib/plan/types';

/**
 * Identity colours. Each tier owns a two-stop gradient (used for the level ring,
 * hero glow and badges); each stat owns one hue so it reads the same on every screen.
 */
export const TIER_COLORS: Record<string, readonly [string, string]> = {
  ember: ['#FF6A3D', '#FFB347'],
  iron: ['#8E9AAE', '#DCE2EC'],
  steel: ['#3FC7E0', '#B4F1FB'],
  storm: ['#7B6CFF', '#4ED8FF'],
  apex: ['#FFB627', '#FFE58A'],
  mythic: ['#FF4FD8', '#9B5CFF'],
};

export const STAT_COLORS: Record<Stat, string> = {
  strength: '#FF6B5B',
  discipline: '#8E7DFF',
  vitality: '#3EE6A0',
  wealth: '#FFBE4D',
  intellect: '#4ED8FF',
  charisma: '#FF7FD1',
};

/** `#RRGGBB` + opacity (0..1) → `#RRGGBBAA`. */
export function alpha(hex: string, a: number): string {
  if (!hex.startsWith('#') || hex.length !== 7) return hex;
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${v}`;
}
