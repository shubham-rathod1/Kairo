import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { useToast } from '@/store/toast';
import { alpha, radius, space, useTheme } from '@/theme';

/** Root-level toast, above the tab bar. Rendered once in the root layout. */
export function Toast() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast((s) => s.current);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 108, alignItems: 'center' }}>
      {toast ? (
      <Animated.View
        key={toast.id}
        entering={FadeInDown.duration(220)}
        exiting={FadeOutDown.duration(220)}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          paddingHorizontal: space.lg,
          height: 44,
          borderRadius: radius.full,
          backgroundColor: c.surfaceContainerHighest,
          borderWidth: 1,
          borderColor: c.hairline,
        }}>
        <Icon name="checkCircle" size={18} color={c.success} />
        <AppText variant="label" color="onSurface">
          {toast.text}
        </AppText>
        {toast.xp ? (
          <View style={{ paddingHorizontal: space.sm, height: 22, borderRadius: radius.full, justifyContent: 'center', backgroundColor: alpha(c.tertiary, 0.16) }}>
            <AppText variant="labelSmall" color="tertiary" style={{ letterSpacing: 0.4 }}>
              +{toast.xp} XP
            </AppText>
          </View>
        ) : null}
      </Animated.View>
      ) : null}
    </View>
  );
}
