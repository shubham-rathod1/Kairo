/**
 * Kairo brand palette, declared as dark/light pairs (dark is the signature look).
 * Built on Material 3 roles so Android surfaces, containers and "on" colours line up.
 * Never hard-code a hex outside this file.
 */
const dark = {
  background: '#0A0A12',
  surface: '#0A0A12',
  surfaceContainerLow: '#12121C',
  surfaceContainer: '#171723',
  surfaceContainerHigh: '#20202E',
  surfaceContainerHighest: '#2A2A3A',
  onSurface: '#ECEAF7',
  onSurfaceVariant: '#A9A6C2',
  outline: '#6E6A88',
  outlineVariant: '#33314A',
  primary: '#A992FF',
  onPrimary: '#1D0B5C',
  primaryContainer: '#3A2A8C',
  onPrimaryContainer: '#E6DEFF',
  secondary: '#5CC8FF',
  onSecondary: '#00344D',
  secondaryContainer: '#0F4B6B',
  onSecondaryContainer: '#CBEBFF',
  tertiary: '#FFB86B',
  tertiaryContainer: '#5C3700',
  onTertiaryContainer: '#FFDDB8',
  success: '#5BE0A2',
  error: '#FF8A9A',
  errorContainer: '#6B1A28',
  scrim: 'rgba(0,0,0,0.6)',
  ripple: 'rgba(169,146,255,0.18)',
};

type Palette = { [K in keyof typeof dark]: string };

const light: Palette = {
  background: '#FCF8FF',
  surface: '#FCF8FF',
  surfaceContainerLow: '#F6F2FC',
  surfaceContainer: '#F0ECF7',
  surfaceContainerHigh: '#EAE6F1',
  surfaceContainerHighest: '#E4E0EB',
  onSurface: '#1B1A23',
  onSurfaceVariant: '#4A4659',
  outline: '#7A768A',
  outlineVariant: '#CBC5DB',
  primary: '#5A3FD6',
  onPrimary: '#FFFFFF',
  primaryContainer: '#E6DEFF',
  onPrimaryContainer: '#1D0B5C',
  secondary: '#00668F',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#C7E7FF',
  onSecondaryContainer: '#001E2E',
  tertiary: '#8A5100',
  tertiaryContainer: '#FFDCBD',
  onTertiaryContainer: '#2C1600',
  success: '#0F8A57',
  error: '#BA1A3A',
  errorContainer: '#FFDADC',
  scrim: 'rgba(0,0,0,0.4)',
  ripple: 'rgba(90,63,214,0.14)',
};

export const palettes = { dark, light };
export type { Palette };
