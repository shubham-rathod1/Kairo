import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Modal, Pressable, View } from 'react-native';
import Animated, { Easing, FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { INK, STAT_COLORS, alpha, motion, radius, space, useTheme } from '@/theme';

const SPARK_COLORS = Object.values(STAT_COLORS);

/** One spark flying out from the centre and fading. */
function Spark({ angle, distance, color, size, delay }: { angle: number; distance: number; color: string; size: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value === 0 ? 0 : t.value < 0.15 ? t.value / 0.15 : 1 - (t.value - 0.15) / 0.85,
    transform: [{ translateX: Math.cos(angle) * distance * t.value }, { translateY: Math.sin(angle) * distance * t.value }, { scale: 1 - 0.5 * t.value }],
  }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

/**
 * A ring of sparks that bursts once from the centre of its parent. Purely decorative:
 * sits behind content (render it first) and ignores touches.
 */
export function Burst({ colors = SPARK_COLORS, count = 18, distance = 120, delay = 120 }: { colors?: readonly string[]; count?: number; distance?: number; delay?: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      {Array.from({ length: count }, (_, i) => (
        <Spark
          key={i}
          angle={(i / count) * Math.PI * 2 + (i % 2 ? 0.12 : 0)}
          distance={distance * (i % 3 === 0 ? 1 : i % 3 === 1 ? 0.78 : 0.6)}
          color={colors[i % colors.length]!}
          size={i % 3 === 0 ? 8 : 6}
          delay={delay + (i % 3) * 40}
        />
      ))}
    </View>
  );
}

/**
 * Peak moment of the Quests tab: the last daily quest is ticked. A green medallion pops in with a
 * spark burst, the day's XP, and one tap (or a few seconds) to carry on. Shown once per clear.
 */
export function DayCleared({ visible, xp, onClose }: { visible: boolean; xp: number; onClose: () => void }) {
  const c = useTheme();
  useEffect(() => {
    if (!visible) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const t = setTimeout(onClose, 4200);
    return () => clearTimeout(t);
  }, [visible, onClose]);
  if (!visible) return null;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: c.scrim, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <Animated.View
          entering={ZoomIn.springify().damping(14)}
          style={{ width: '100%', maxWidth: 340, backgroundColor: c.surfaceContainerHigh, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderColor: alpha(c.success, 0.35), padding: space.xl, gap: space.md, alignItems: 'center', overflow: 'hidden' }}>
          <LinearGradient pointerEvents="none" colors={[alpha(c.success, 0.26), 'transparent']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 220 }} />
          <View style={{ width: 200, height: 132, alignItems: 'center', justifyContent: 'center' }}>
            <Burst distance={96} />
            <Animated.View entering={ZoomIn.delay(80).springify().damping(9)} style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: c.success, alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 32px ${alpha(c.success, 0.55)}` }}>
              <Icon name="check" size={46} color={INK} />
            </Animated.View>
          </View>
          <AppText variant="headline" style={{ textAlign: 'center' }}>
            Day cleared
          </AppText>
          <Animated.View entering={FadeIn.delay(motion.base)} style={{ alignItems: 'center', gap: space.xs }}>
            <AppText variant="number" color="tertiary">
              +{xp} XP
            </AppText>
            <AppText color="onSurfaceVariant" style={{ textAlign: 'center' }}>
              Every daily quest done. Your streak is safe for today.
            </AppText>
          </Animated.View>
          <View style={{ alignSelf: 'stretch', paddingTop: space.sm }}>
            <Button label="Keep climbing" onPress={onClose} fullWidth colors={[c.success, c.secondary]} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
