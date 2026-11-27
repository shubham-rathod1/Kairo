import type { Palette } from '@/theme';
import { fonts } from '@/theme';

/** Native stack header styled for Kairo: flat Material top app bar, brand title face. */
export function stackOptions(c: Palette) {
  return {
    headerStyle: { backgroundColor: c.background },
    headerTintColor: c.onSurface,
    headerTitleStyle: { fontFamily: fonts.displayMedium, fontSize: 22 },
    headerShadowVisible: false,
    contentStyle: { backgroundColor: c.background },
  } as const;
}
