import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Modal, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Pill } from '@/components/bits';
import { Button } from '@/components/button';
import { Burst } from '@/components/celebration';
import { ProgressRing } from '@/components/progress-ring';
import { tierForLevel } from '@/lib/progress';
import { TIER_COLORS, alpha, radius, space, useTheme } from '@/theme';

/** Rare celebration (one per level): tier-coloured ring that fills, big number, short line. */
export function LevelUp({ level, onClose }: { level: number | null; onClose: () => void }) {
  const c = useTheme();
  useEffect(() => {
    if (level) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [level]);
  if (!level) return null;
  const tier = tierForLevel(level);
  const newTier = tier.minLevel === level;
  const colors = TIER_COLORS[tier.id] ?? [c.accentStart, c.accentEnd];

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: c.scrim, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
        <Animated.View
          entering={ZoomIn.springify().damping(14)}
          style={{ width: '100%', maxWidth: 360, backgroundColor: c.surfaceContainerHigh, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, borderColor: alpha(colors[0], 0.35), padding: space.xl, gap: space.lg, alignItems: 'center', overflow: 'hidden' }}>
          <LinearGradient pointerEvents="none" colors={[alpha(colors[0], 0.3), 'transparent']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 260 }} />
          <Pill label={newTier ? 'New tier reached' : 'Level up'} color={colors[0]} icon={newTier ? 'trophy' : 'spark'} />
          <Animated.View entering={FadeIn.delay(150)}>
            <Burst colors={[colors[0], colors[1], c.tertiary]} distance={130} count={22} delay={250} />
            <ProgressRing progress={1} size={168} stroke={12} colors={colors}>
              <AppText variant="labelSmall" color="onSurfaceVariant">
                Level
              </AppText>
              <AppText variant="hero">{level}</AppText>
            </ProgressRing>
          </Animated.View>
          <AppText variant="headline" style={{ textAlign: 'center' }}>
            {newTier ? `You are now ${tier.name}` : 'Stronger than yesterday'}
          </AppText>
          <AppText color="onSurfaceVariant" style={{ textAlign: 'center' }}>
            {newTier ? 'A new tier, a new standard. Keep climbing.' : `${tier.name} tier. Your stats grow with every quest.`}
          </AppText>
          <View style={{ alignSelf: 'stretch' }}>
            <Button label="Continue" onPress={onClose} fullWidth colors={colors} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
