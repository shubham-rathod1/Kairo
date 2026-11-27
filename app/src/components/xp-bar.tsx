import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion, radius, useTheme } from '@/theme';

/**
 * Linear progress with a gradient fill. Animates on change so earning XP feels like
 * something happened. Pass `colors` for a custom gradient or `color` for a solid fill.
 */
export function XpBar({ progress, height = 8, color, colors }: { progress: number; height?: number; color?: string; colors?: readonly [string, string] }) {
  const c = useTheme();
  const value = useSharedValue(0);

  useEffect(() => {
    value.value = withTiming(Math.max(0, Math.min(1, progress)), { duration: motion.slow });
  }, [progress, value]);

  const fill = useAnimatedStyle(() => ({ width: `${value.value * 100}%` }));
  const stops = colors ?? (color ? ([color, color] as const) : ([c.accentStart, c.accentEnd] as const));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
      style={{ height, borderRadius: radius.full, backgroundColor: c.surfaceContainerHighest, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: radius.full, overflow: 'hidden' }, fill]}>
        <LinearGradient colors={stops} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}
