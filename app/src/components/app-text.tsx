import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { interFor, type as typeRamp, useTheme, type Palette, type TypeVariant } from '@/theme';

type Props = TextProps & { variant?: TypeVariant; color?: keyof Palette };

/**
 * Themed text. Sora styles pass through; any other text gets the Inter file for its weight
 * (and no synthetic `fontWeight`, which would double-bold a custom font on Android).
 */
export function AppText({ variant = 'body', color = 'onSurface', style, ...rest }: Props) {
  const c = useTheme();
  const flat = StyleSheet.flatten([typeRamp[variant] as TextStyle, { color: c[color] }, style]) ?? {};
  const family = flat.fontFamily;
  const resolved: TextStyle = !family || family.startsWith('Inter') ? { ...flat, fontFamily: interFor(flat.fontWeight), fontWeight: undefined } : flat;
  return <Text {...rest} style={resolved} />;
}
