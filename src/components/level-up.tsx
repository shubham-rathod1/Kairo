import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Modal, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { tierForLevel } from '@/lib/progress';
import { radius, space, useTheme } from '@/theme';

/** Rare celebration (one per level), so a centred dialog with an entrance is justified here. */
export function LevelUp({ level, onClose }: { level: number | null; onClose: () => void }) {
  const c = useTheme();
  useEffect(() => {
    if (level) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [level]);
  if (!level) return null;
  const tier = tierForLevel(level);
  const newTier = tier.minLevel === level;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: c.scrim, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={{ width: '100%', maxWidth: 360, backgroundColor: c.surfaceContainerHigh, borderRadius: radius.xl, padding: space.xl, gap: space.lg, alignItems: 'center' }}>
          <View style={{ width: 72, height: 72, borderRadius: radius.full, backgroundColor: c.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={newTier ? 'trophy' : 'spark'} size={40} color={c.onPrimaryContainer} />
          </View>
          <AppText variant="labelSmall" color="secondary">
            {newTier ? 'New tier reached' : 'Level up'}
          </AppText>
          <AppText variant="displayLarge">{level}</AppText>
          <AppText color="onSurfaceVariant" style={{ textAlign: 'center' }}>
            {newTier ? `You are now ${tier.name}. Keep climbing.` : `${tier.name} tier. Your stats grow with every quest.`}
          </AppText>
          <Button label="Continue" onPress={onClose} fullWidth />
        </Animated.View>
      </View>
    </Modal>
  );
}
