import { Pressable, View } from 'react-native';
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
  const hide = useToast((s) => s.hide);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 108, alignItems: 'center' }}>
      {toast ? (
      <Animated.View
        key={toast.id}
        pointerEvents={toast.action ? 'auto' : 'none'}
        entering={FadeInDown.duration(220)}
        exiting={FadeOutDown.duration(220)}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          paddingLeft: space.lg,
          paddingRight: toast.action ? space.xs : space.lg,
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
        {toast.action ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toast.action.label}
            hitSlop={6}
            onPress={() => {
              toast.action?.onPress();
              hide(toast.id);
            }}
            style={({ pressed }) => ({ height: 36, paddingHorizontal: space.md, marginLeft: space.xs, borderRadius: radius.full, justifyContent: 'center', backgroundColor: pressed ? c.surfaceContainerHigh : 'transparent' })}>
            <AppText variant="label" style={{ color: c.accentText, fontWeight: '700' }}>
              {toast.action.label}
            </AppText>
          </Pressable>
        ) : null}
      </Animated.View>
      ) : null}
    </View>
  );
}
