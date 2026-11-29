import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Modal, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Pill } from '@/components/bits';
import { Button } from '@/components/button';
import { ProgressRing } from '@/components/progress-ring';
import { rankCreed, rankTitle } from '@/lib/hunt';
import { tierForLevel } from '@/lib/progress';
import { TIER_COLORS, alpha, radius, space, useTheme } from '@/theme';

/** Rare celebration (one per level): tier-coloured ring that fills, big number, short line. A new tier is a rank-up. */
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
          <Pill label={newTier ? 'Rank up' : 'Level up'} color={colors[0]} icon={newTier ? 'trophy' : 'spark'} />
          <Animated.View entering={FadeIn.delay(150)}>
            <ProgressRing progress={1} size={168} stroke={12} colors={colors}>
              <AppText variant="labelSmall" color="onSurfaceVariant">
                Level
              </AppText>
              <AppText variant="hero">{level}</AppText>
            </ProgressRing>
          </Animated.View>
          <AppText variant="headline" style={{ textAlign: 'center' }}>
            {newTier ? `You rose to ${rankTitle(tier.id)}` : 'Stronger than yesterday'}
          </AppText>
          <AppText color="onSurfaceVariant" style={{ textAlign: 'center' }}>
            {newTier ? rankCreed(tier.id) : `${rankTitle(tier.id)}. Every quest you clear makes you harder to stop.`}
          </AppText>
          <View style={{ alignSelf: 'stretch' }}>
            <Button label={newTier ? 'Rise' : 'Continue'} onPress={onClose} fullWidth colors={colors} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
