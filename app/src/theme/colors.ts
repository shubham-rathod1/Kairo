/**
 * Kairo palette, "night forge": near-black with tonal glass surfaces, an electric
 * violet → cyan accent, and gold reserved for XP. Dark is the signature look.
 * Material 3 role names stay so Android surfaces and "on" colours line up.
 * Never hard-code a hex outside src/theme.
 */
const dark = {
  background: '#06060B',
  surface: '#06060B',
  surfaceContainerLow: '#0D0D15',
  surfaceContainer: '#12121C',
  surfaceContainerHigh: '#191925',
  surfaceContainerHighest: '#232332',
  onSurface: '#F3F2FA',
  onSurfaceVariant: '#9896AE',
  outline: '#5A5872',
  outlineVariant: 'rgba(255,255,255,0.07)',
  hairline: 'rgba(255,255,255,0.08)',
  highlight: 'rgba(255,255,255,0.05)',
  primary: '#8E7DFF',
  onPrimary: '#0A0620',
  primaryContainer: '#251F5E',
  onPrimaryContainer: '#E3DEFF',
  secondary: '#4ED8FF',
  onSecondary: '#002230',
  secondaryContainer: '#0F3242',
  onSecondaryContainer: '#C7F1FF',
  tertiary: '#FFBE4D',
  tertiaryContainer: '#3D2A06',
  onTertiaryContainer: '#FFE2B0',
  success: '#3EE6A0',
  error: '#FF6B81',
  errorContainer: '#3F1019',
  scrim: 'rgba(3,3,8,0.78)',
  ripple: 'rgba(142,125,255,0.16)',
  accentStart: '#8E7DFF',
  accentEnd: '#4ED8FF',
};

type Palette = { [K in keyof typeof dark]: string };

const light: Palette = {
  background: '#F6F5FB',
  surface: '#F6F5FB',
  surfaceContainerLow: '#FFFFFF',
  surfaceContainer: '#FFFFFF',
  surfaceContainerHigh: '#F0EEF8',
  surfaceContainerHighest: '#E7E4F2',
  onSurface: '#14131C',
  onSurfaceVariant: '#5E5B70',
  outline: '#8D8AA0',
  outlineVariant: 'rgba(20,19,40,0.08)',
  hairline: 'rgba(20,19,40,0.08)',
  highlight: 'rgba(255,255,255,0.6)',
  primary: '#5B45E0',
  onPrimary: '#FFFFFF',
  primaryContainer: '#E6E1FF',
  onPrimaryContainer: '#1C0E66',
  secondary: '#0088B8',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#D3F1FF',
  onSecondaryContainer: '#002433',
  tertiary: '#A86500',
  tertiaryContainer: '#FFE7C2',
  onTertiaryContainer: '#2E1A00',
  success: '#0E9E62',
  error: '#D0203F',
  errorContainer: '#FFE0E4',
  scrim: 'rgba(10,10,20,0.45)',
  ripple: 'rgba(91,69,224,0.12)',
  accentStart: '#6B55F0',
  accentEnd: '#12A9DB',
};

export const palettes = { dark, light };
export type { Palette };
