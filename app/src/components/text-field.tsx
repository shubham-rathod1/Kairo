import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { alpha, radius, space, type as typeRamp, useTheme } from '@/theme';

/** `hint`: quiet help text under the field, replaced by `error` when there is one. */
type Props = Omit<TextInputProps, 'style'> & { label: string; suffix?: string; error?: string; hint?: string; password?: boolean };

/** Rounded glass field with a persistent small-caps label; the edge lights up on focus. */
export function TextField({ label, suffix, error, hint, password, onFocus, onBlur, ...rest }: Props) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const edge = error ? c.error : focused ? c.primary : c.hairline;

  return (
    <View style={{ gap: space.xs }}>
      <View
        style={{
          backgroundColor: focused ? alpha(c.primary, 0.06) : c.surfaceContainer,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          borderWidth: 1,
          borderColor: edge,
          paddingHorizontal: space.lg,
          paddingTop: space.sm + 2,
          paddingBottom: space.xs,
        }}>
        <AppText variant="labelSmall" style={{ color: error ? c.error : focused ? c.primary : c.onSurfaceVariant, fontSize: 10.5, letterSpacing: 1.2 }}>
          {label}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TextInput
            {...rest}
            secureTextEntry={password ? hidden : rest.secureTextEntry}
            autoCapitalize={password ? 'none' : rest.autoCapitalize}
            autoCorrect={password ? false : rest.autoCorrect}
            accessibilityLabel={label}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            placeholderTextColor={c.outline}
            selectionColor={c.primary}
            cursorColor={c.primary}
            style={[typeRamp.body, { flex: 1, minWidth: 0, color: c.onSurface, paddingVertical: space.xs, minHeight: 34, fontWeight: '500' }, process.env.EXPO_OS === 'web' && ({ outlineStyle: 'none' } as object)]}
          />
          {suffix ? (
            <AppText color="onSurfaceVariant" style={{ marginLeft: space.sm }}>
              {suffix}
            </AppText>
          ) : null}
          {password ? (
            <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Show password' : 'Hide password'} hitSlop={12} onPress={() => setHidden((h) => !h)} style={{ marginLeft: space.sm }}>
              <Icon name={hidden ? 'eye' : 'eyeOff'} size={20} color={c.onSurfaceVariant} />
            </Pressable>
          ) : null}
        </View>
      </View>
      {error ? (
        <AppText variant="bodySmall" color="error" style={{ paddingHorizontal: space.sm }}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ paddingHorizontal: space.sm }}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
