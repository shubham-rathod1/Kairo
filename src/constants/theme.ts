
import { Platform } from 'react-native';

/**
 * Kairo palette. Dark is the primary look (night-sky violet with an
 * electric-blue "system" glow); light is a calmer daytime variant.
 * Keep every colour here so screens never hard-code hex values.
 */
export const Colors = {
  dark: {
    background: '#07070F',
    surface: '#12121F',
    surfaceRaised: '#1B1B2E',
    border: '#2A2A44',
    text: '#EDEBFF',
    textSecondary: '#9C98C4',
    primary: '#7C5CFF',
    glow: '#3FB8FF',
    success: '#3DDC97',
    warning: '#FFB547',
    danger: '#FF5C7A',
  },
  light: {
    background: '#F7F6FF',
    surface: '#FFFFFF',
    surfaceRaised: '#EFEDFF',
    border: '#DAD6F5',
    text: '#14122B',
    textSecondary: '#5D5980',
    primary: '#5B3DF0',
    glow: '#0A8BD6',
    success: '#13A66B',
    warning: '#C27A00',
    danger: '#D4294A',
  },
} as const;

export type Palette = Record<keyof (typeof Colors)['dark'], string>;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', mono: 'ui-monospace' },
  web: { sans: 'system-ui, sans-serif', mono: 'ui-monospace, monospace' },
  default: { sans: 'normal', mono: 'monospace' },
});

export const Spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const Radius = { sm: 8, md: 14, lg: 22 } as const;
