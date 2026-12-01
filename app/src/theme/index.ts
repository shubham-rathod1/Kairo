import { useColorScheme } from 'react-native';

import { useAppearance } from '@/store/appearance';

import { palettes, type Palette } from './colors';

export type { Palette };
export { HERO, INK, MOOD_COLORS, NOTIFICATION_ACCENT, ON_BRAND, STAT_COLORS, TIER_COLORS, WELCOME, alpha } from './accents';

/** 4-pt grid with distinct steps so proximity means something: row < group < section. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 44 } as const;

/** Screen side gutter and the gap between a screen's sections: generous, so the app breathes. */
export const layout = { gutter: 20, section: 28, card: 24 } as const;

/** Soft, generous corners: cards 24, tiles 16, controls fully round. */
export const radius = { xs: 6, sm: 10, md: 14, lg: 20, xl: 24, hero: 28, full: 999 } as const;

/**
 * Type ramp. Body text stays on the system face (Roboto on Android) for readability;
 * the brand face (Sora) carries numbers, levels and titles.
 */
export const fonts = {
  display: 'Sora_700Bold',
  displayMedium: 'Sora_600SemiBold',
} as const;

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 64, lineHeight: 68, letterSpacing: -1 },
  displayLarge: { fontFamily: fonts.display, fontSize: 44, lineHeight: 48, letterSpacing: -0.5 },
  displaySmall: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.3 },
  headline: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, letterSpacing: -0.2 },
  section: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  titleSmall: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24 },
  bodySmall: { fontSize: 13.5, lineHeight: 19 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '700', letterSpacing: 0.1 },
  labelSmall: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.9, textTransform: 'uppercase' },
  number: { fontFamily: fonts.display, fontSize: 22, lineHeight: 26 },
} as const;

export type TypeVariant = keyof typeof type;

/** Motion tokens (ms). Short for feedback, longer only for rare celebration moments. */
export const motion = { fast: 120, base: 220, slow: 600 } as const;

/** Dark unless the user picked Light, or picked System and the phone is in light mode. */
export function useIsDark(): boolean {
  const system = useColorScheme();
  const pref = useAppearance((s) => s.pref);
  return pref === 'system' ? system !== 'light' : pref === 'dark';
}

export function useTheme(): Palette {
  return useIsDark() ? palettes.dark : palettes.light;
}
