import type { Stat } from '@/lib/plan/types';

/**
 * Identity colours. Each tier owns a two-stop gradient (used for the level ring,
 * hero glow and badges); each stat owns one hue so it reads the same on every screen.
 */
export const TIER_COLORS: Record<string, readonly [string, string]> = {
  ember: ['#F28C38', '#E8B04A'],
  iron: ['#8E9AAE', '#DCE2EC'],
  steel: ['#3FC7E0', '#B4F1FB'],
  storm: ['#7B6CFF', '#4ED8FF'],
  apex: ['#FFB627', '#FFE58A'],
  mythic: ['#FF4FD8', '#9B5CFF'],
};

export const STAT_COLORS: Record<Stat, string> = {
  strength: '#F07A5A',
  discipline: '#8B7CF6',
  vitality: '#6FBF8E',
  wealth: '#E8B04A',
  intellect: '#5BC0EB',
  charisma: '#E77FB3',
};

/** Dark ink for icons and labels sitting on a bright accent fill (gradients, filled tiles, checks). */
export const INK = '#1A1208';

/** White label on the brand violet → cyan gradient (filled Button without custom colours). */
export const ON_BRAND = '#1A1208';

/** Second stops for each tab's hero gradient, paired with its stat colour. */
export const HERO = {
  train: ['#F28C38', '#F28C38'],
  wealth: ['#E8B04A', '#E8B04A'],
  streak: ['#F28C38', '#F28C38'],
} as const satisfies Record<string, readonly [string, string]>;

/**
 * First-screen palette (Welcome): Royal Purple, White and Sunglow Gold. Fixed in light and dark mode.
 * Only the welcome screen uses it for now; the rest of the app keeps Forge at Dusk.
 */
export const WELCOME = {
  purple: '#723CD6', // Royal Purple
  purpleLight: '#8F5CF0',
  purpleDeep: '#3F1A8C',
  white: '#FCFFFF', // White
  gold: '#EDB158', // Sunglow Gold
  goldLight: '#F7D594',
  ink: '#2A1158', // text on gold
} as const;

/** Journal mood, 1 (very low) to 5 (great). */
export const MOOD_COLORS = ['#FF5C7A', '#FF9A5C', '#F5C84B', '#7BE07B', '#4BE3C8'] as const;

/** Notification LED / accent on Android (outside the React tree, so not from the palette hook). */
export const NOTIFICATION_ACCENT = '#F28C38';

/** `#RRGGBB` + opacity (0..1) → `#RRGGBBAA`. */
export function alpha(hex: string, a: number): string {
  if (!hex.startsWith('#') || hex.length !== 7) return hex;
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${v}`;
}
