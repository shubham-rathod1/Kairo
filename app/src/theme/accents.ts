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

/** Dark ink for icons and labels sitting on a bright accent fill (gradients, filled tiles, checks). */
export const INK = '#0A0A12';

/** White label on the brand violet → cyan gradient (filled Button without custom colours). */
export const ON_BRAND = '#FFFFFF';

/** Second stops for each tab's hero gradient, paired with its stat colour. */
export const HERO = {
  train: ['#FF6B5B', '#FFB347'],
  wealth: ['#FFBE4D', '#FF8A3D'],
  streak: ['#FFBE4D', '#FF7A3D'],
} as const satisfies Record<string, readonly [string, string]>;

/**
 * Hunter theme. The streak flame by state (outer stop, inner core) and the weekly gate (crimson rift into violet).
 */
export const FLAME = {
  blazing: ['#FF5A2C', '#FFE58A'],
  lit: ['#FF6A3D', '#FFC24D'],
  embers: ['#9A3A1E', '#FF8A3D'],
  cold: ['#4A4860', '#6B6880'],
} as const satisfies Record<'blazing' | 'lit' | 'embers' | 'cold', readonly [string, string]>;

export const GATE = ['#FF4D6D', '#8E7DFF'] as const;

/** Journal mood, 1 (very low) to 5 (great). */
export const MOOD_COLORS = ['#FF5C7A', '#FF9A5C', '#F5C84B', '#7BE07B', '#4BE3C8'] as const;

/** Notification LED / accent on Android (outside the React tree, so not from the palette hook). */
export const NOTIFICATION_ACCENT = '#7C5CFF';

/** `#RRGGBB` + opacity (0..1) → `#RRGGBBAA`. */
export function alpha(hex: string, a: number): string {
  if (!hex.startsWith('#') || hex.length !== 7) return hex;
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${v}`;
}
