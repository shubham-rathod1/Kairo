import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { INK, ON_BRAND, radius, space, useTheme } from '@/theme';

type Variant = 'filled' | 'tonal' | 'text' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  size?: 'md' | 'sm';
  /** Custom gradient for a filled button (dark label is used on it). */
  colors?: readonly [string, string];
};

/**
 * Pill button. Filled uses the violet → cyan accent gradient (the one place the brand
 * gradient appears on controls); tonal is a glass pill; text is for secondary actions.
 */
export function Button({ label, onPress, variant = 'filled', icon, disabled, loading, fullWidth, size = 'md', colors }: Props) {
  const c = useTheme();
  const filled = variant === 'filled';
  const fg = filled ? (colors ? INK : ON_BRAND) : variant === 'danger' ? c.error : variant === 'tonal' ? c.onSurface : c.primary;
  const inactive = disabled || loading;
  const height = fullWidth ? 56 : size === 'sm' ? 36 : 44;

  return (
    <View
      style={{
        borderRadius: radius.full,
        overflow: 'hidden',
        alignSelf: fullWidth ? 'stretch' : 'flex-start',
        opacity: disabled ? 0.4 : 1,
        borderWidth: variant === 'tonal' || variant === 'danger' ? 1 : 0,
        borderColor: variant === 'danger' ? c.errorContainer : c.hairline,
      }}>
      {filled ? (
        <LinearGradient colors={colors ?? [c.accentStart, c.accentEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive }}
        disabled={inactive}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress();
        }}
        android_ripple={{ color: filled ? 'rgba(255,255,255,0.22)' : c.ripple }}
        style={({ pressed }) => ({
          minHeight: height,
          paddingHorizontal: size === 'sm' ? space.lg : space.xl,
          backgroundColor: variant === 'tonal' ? c.surfaceContainerHigh : variant === 'danger' ? c.errorContainer : 'transparent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.sm,
          opacity: pressed && process.env.EXPO_OS !== 'android' ? 0.85 : 1,
        })}>
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <>
            {icon && !fullWidth ? <Icon name={icon} size={size === 'sm' ? 16 : 18} color={fg} /> : null}
            <AppText variant="label" style={{ color: fg, fontSize: fullWidth ? 16 : size === 'sm' ? 13 : 14 }}>
              {label}
            </AppText>
            {icon && fullWidth ? <Icon name={icon} size={20} color={fg} /> : null}
          </>
        )}
      </Pressable>
    </View>
  );
}
