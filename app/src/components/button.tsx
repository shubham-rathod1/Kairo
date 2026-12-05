import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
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
  /** Looks disabled but still takes the tap, so the screen can say what is missing. */
  dimmed?: boolean;
};

/** A second tap this soon after the first is the same intent (a double tap), not a new press. */
const REPEAT_MS = 600;

/**
 * Pill button. Filled is a solid accent (the screen's colour when `colors` is given);
 * tonal is a soft neutral pill; text is for secondary actions.
 */
export function Button({ label, onPress, variant = 'filled', icon, disabled, loading, fullWidth, size = 'md', colors, tone, dimmed }: Props) {
  const c = useTheme();
  const lastPress = useRef(0);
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
        opacity: disabled || dimmed ? 0.4 : 1,
        backgroundColor: filled ? (tone ? tone.bg : colors ? colors[0] : c.primary) : 'transparent',
      }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive }}
        disabled={inactive}
        onPress={() => {
          // Users tapped Save again when the first tap seemed slow, which saved twice or went back twice.
          const now = Date.now();
          if (now - lastPress.current < REPEAT_MS) return;
          lastPress.current = now;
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
          // Pressed state on every platform (the ripple alone was easy to miss on a filled button).
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        })}>
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <>
            {icon && !fullWidth ? <Icon name={icon} size={size === 'sm' ? 16 : 18} color={fg} /> : null}
            <AppText variant="label" style={{ color: fg, fontSize: fullWidth ? 16 : size === 'sm' ? 13 : 14 }}>
              {label}
            </AppText>
          </>
        )}
      </Pressable>
    </View>
  );
}
