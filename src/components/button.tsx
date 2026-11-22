import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

type Variant = 'filled' | 'tonal' | 'text';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
};

/** Material 3 button: ripple on Android, dim on press elsewhere. 40dp min, 56dp when full width. */
export function Button({ label, onPress, variant = 'filled', icon, disabled, loading, fullWidth }: Props) {
  const c = useTheme();
  const bg = variant === 'filled' ? c.primary : variant === 'tonal' ? c.secondaryContainer : 'transparent';
  const fg = variant === 'filled' ? 'onPrimary' : variant === 'tonal' ? 'onSecondaryContainer' : 'primary';
  const inactive = disabled || loading;

  return (
    <View style={{ borderRadius: radius.full, overflow: 'hidden', alignSelf: fullWidth ? 'stretch' : 'flex-start', opacity: disabled ? 0.38 : 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive }}
        disabled={inactive}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress();
        }}
        android_ripple={{ color: c.ripple }}
        style={({ pressed }) => ({
          minHeight: fullWidth ? 56 : 40,
          paddingHorizontal: space.xl,
          backgroundColor: bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.sm,
          opacity: pressed && process.env.EXPO_OS !== 'android' ? 0.85 : 1,
        })}>
        {loading ? (
          <ActivityIndicator color={c[fg]} />
        ) : (
          <>
            <AppText variant="label" color={fg} style={{ fontSize: fullWidth ? 16 : 14 }}>
              {label}
            </AppText>
            {icon ? <Icon name={icon} size={18} color={c[fg]} /> : null}
          </>
        )}
      </Pressable>
    </View>
  );
}
