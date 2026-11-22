import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { radius, space, type as typeRamp, useTheme } from '@/theme';

type Props = Omit<TextInputProps, 'style'> & { label: string; suffix?: string; error?: string; password?: boolean };

/** Material 3 filled text field with a persistent label and an active indicator line. */
export function TextField({ label, suffix, error, password, onFocus, onBlur, ...rest }: Props) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const indicator = error ? c.error : focused ? c.primary : c.outline;

  return (
    <View style={{ gap: space.xs }}>
      <View
        style={{
          backgroundColor: c.surfaceContainerHighest,
          borderTopLeftRadius: radius.xs,
          borderTopRightRadius: radius.xs,
          borderBottomWidth: focused ? 2 : 1,
          borderBottomColor: indicator,
          paddingHorizontal: space.lg,
          paddingTop: space.sm,
          paddingBottom: focused ? space.sm - 1 : space.sm,
        }}>
        <AppText variant="bodySmall" style={{ color: error ? c.error : focused ? c.primary : c.onSurfaceVariant, fontSize: 12 }}>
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
            style={[typeRamp.body, { flex: 1, minWidth: 0, color: c.onSurface, paddingVertical: space.xs, minHeight: 32 }, process.env.EXPO_OS === 'web' && ({ outlineStyle: 'none' } as object)]}
          />
          {suffix ? <AppText color="onSurfaceVariant" style={{ marginLeft: space.sm }}>{suffix}</AppText> : null}
          {password ? (
            <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Show password' : 'Hide password'} hitSlop={12} onPress={() => setHidden((h) => !h)} style={{ marginLeft: space.sm }}>
              <Icon name={hidden ? 'eye' : 'eyeOff'} size={22} color={c.onSurfaceVariant} />
            </Pressable>
          ) : null}
        </View>
      </View>
      {error ? (
        <AppText variant="bodySmall" color="error" style={{ paddingHorizontal: space.lg }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
