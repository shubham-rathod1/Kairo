import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { useAppUpdate } from '@/lib/app-update';
import { alpha, radius, space, useTheme } from '@/theme';

/** Shown on Quests once a new update has downloaded: one tap restarts into it. */
export function UpdateBanner() {
  const c = useTheme();
  const ready = useAppUpdate((s) => s.status === 'ready');
  const restart = useAppUpdate((s) => s.restart);
  if (!ready) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Update ready, tap to restart"
      onPress={() => void restart()}
      android_ripple={{ color: c.ripple }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, minHeight: 44, borderRadius: radius.full, backgroundColor: alpha(c.success, 0.14), borderWidth: 1, borderColor: alpha(c.success, 0.3), overflow: 'hidden' }}>
      <Icon name="refresh" size={18} color={c.success} />
      <View style={{ flex: 1 }}>
        <AppText variant="label" style={{ color: c.success }}>
          Update ready, tap to restart
        </AppText>
      </View>
    </Pressable>
  );
}
