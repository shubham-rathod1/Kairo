import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { INK, radius, space, useTheme } from '@/theme';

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
  /** Custom fill for a filled button: the first colour is used, with a dark label. */
  colors?: readonly [string, string];
  /** Solid fill and label for a filled button in a tab's own accent. */
  tone?: { bg: string; fg: string };
};

/**
 * Pill button. Filled is a solid accent (the screen's colour when `colors` is given);
 * tonal is a soft neutral pill; text is for secondary actions.
 */
export function Button({ label, onPress, variant = 'filled', icon, disabled, loading, fullWidth, size = 'md', colors, tone }: Props) {
  const c = useTheme();
  const filled = variant === 'filled';
  const fg = filled ? (tone ? tone.fg : colors ? INK : c.onPrimary) : variant === 'danger' ? c.error : variant === 'tonal' ? c.onSurface : c.primary;
  const inactive = disabled || loading;
  const height = fullWidth ? 56 : size === 'sm' ? 36 : 44;

  return (
    <View
      style={{
        borderRadius: radius.full,
        overflow: 'hidden',
        alignSelf: fullWidth ? 'stretch' : 'flex-start',
        opacity: disabled ? 0.4 : 1,
        backgroundColor: filled ? (tone ? tone.bg : colors ? colors[0] : c.primary) : 'transparent',
      }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive }}
        disabled={inactive}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress();
        }}
        android_ripple={{ color: filled ? 'rgba(255,255,255,0.18)' : c.ripple }}
        style={({ pressed }) => ({
          minHeight: height,
          paddingHorizontal: size === 'sm' ? space.lg : space.xl,
          backgroundColor: variant === 'tonal' ? c.surfaceContainerHighest : variant === 'danger' ? c.errorContainer : 'transparent',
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
