import { useColorScheme } from 'react-native';

import { palettes, type Palette } from './colors';

export type { Palette };

/** 4-pt grid with distinct steps so proximity means something: row < group < section. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

/** Material 3 shape scale. */
export const radius = { xs: 4, sm: 8, md: 12, lg: 16, xl: 28, full: 999 } as const;

/**
 * Type ramp. Body text stays on the system face (Roboto on Android) for readability;
 * the brand face (Chakra Petch) is reserved for display numbers, levels and titles.
 */
export const fonts = {
  display: 'ChakraPetch_700Bold',
  displayMedium: 'ChakraPetch_600SemiBold',
} as const;

export const type = {
  displayLarge: { fontFamily: fonts.display, fontSize: 48, lineHeight: 52, letterSpacing: 0.5 },
  displaySmall: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38 },
  headline: { fontFamily: fonts.displayMedium, fontSize: 24, lineHeight: 30 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  titleSmall: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24 },
  bodySmall: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600', letterSpacing: 0.1 },
  labelSmall: { fontFamily: fonts.displayMedium, fontSize: 12, lineHeight: 16, letterSpacing: 1.2, textTransform: 'uppercase' },
} as const;

export type TypeVariant = keyof typeof type;

/** Motion tokens (ms). Short for feedback, longer only for rare celebration moments. */
export const motion = { fast: 120, base: 220, slow: 420 } as const;

export function useTheme(): Palette {
  return useColorScheme() === 'light' ? palettes.light : palettes.dark;
}
