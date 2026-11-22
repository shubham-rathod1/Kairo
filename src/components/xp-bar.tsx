import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion, radius, useTheme } from '@/theme';

/** Linear progress. Animates on change so earning XP feels like something happened. */
export function XpBar({ progress, height = 8, color }: { progress: number; height?: number; color?: string }) {
  const c = useTheme();
  const value = useSharedValue(progress);

  useEffect(() => {
    value.value = withTiming(Math.max(0, Math.min(1, progress)), { duration: motion.slow });
  }, [progress, value]);

  const fill = useAnimatedStyle(() => ({ width: `${value.value * 100}%` }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
      style={{ height, borderRadius: radius.full, backgroundColor: c.surfaceContainerHighest, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: radius.full, backgroundColor: color ?? c.secondary }, fill]} />
    </View>
  );
}
