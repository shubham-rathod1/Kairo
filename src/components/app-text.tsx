import { Text, type TextProps } from 'react-native';

import { type as typeRamp, useTheme, type Palette, type TypeVariant } from '@/theme';

type Props = TextProps & { variant?: TypeVariant; color?: keyof Palette };

export function AppText({ variant = 'body', color = 'onSurface', style, ...rest }: Props) {
  const c = useTheme();
  return <Text {...rest} style={[typeRamp[variant], { color: c[color] }, style]} />;
}
