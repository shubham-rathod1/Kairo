import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { useAppUpdate } from '@/lib/app-update';
import { useStoreUpdate } from '@/lib/store-update';
import { alpha, radius, space, useTheme } from '@/theme';

/**
 * Shown on Quests: "Update ready, tap to restart" once an over-the-air update has downloaded, or
 * "New version on Google Play" when Play has a newer build (one tap opens Play's update sheet).
 */
export function UpdateBanner() {
  const c = useTheme();
  const ready = useAppUpdate((s) => s.status === 'ready');
  const restart = useAppUpdate((s) => s.restart);
  const onPlay = useStoreUpdate((s) => s.update.kind === 'soft');
  const startStore = useStoreUpdate((s) => s.start);
  if (!ready && !onPlay) return null;
  const label = ready ? 'Update ready, tap to restart' : 'New version on Google Play, tap to update';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => void (ready ? restart() : startStore())}
      android_ripple={{ color: c.ripple }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, minHeight: 44, borderRadius: radius.full, backgroundColor: alpha(c.success, 0.14), borderWidth: 1, borderColor: alpha(c.success, 0.3), overflow: 'hidden' }}>
      <Icon name="refresh" size={18} color={c.success} />
      <View style={{ flex: 1 }}>
        <AppText variant="label" style={{ color: c.success }}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}
