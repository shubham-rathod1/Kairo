import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { space, useTheme } from '@/theme';

type Props = {
  title: string;
  body?: string;
  children: ReactNode;
  cta: string;
  canSubmit: boolean;
  onSubmit: () => void;
  loading?: boolean;
  error?: string;
  footer?: ReactNode;
  destructive?: boolean;
};

/** Form layout: headline, fields, inline error, primary action pinned above the keyboard. */
export function FormScreen({ title, body, children, cta, canSubmit, onSubmit, loading, error, footer }: Props) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.xxl }}>
        <View style={{ gap: space.md }}>
          <AppText variant="headline">{title}</AppText>
          {body ? <AppText color="onSurfaceVariant">{body}</AppText> : null}
        </View>
        <View style={{ gap: space.lg }}>{children}</View>
        {error ? (
          <View accessibilityLiveRegion="polite" style={{ backgroundColor: c.errorContainer, borderRadius: 12, padding: space.md }}>
            <AppText variant="bodySmall" style={{ color: c.onSurface }}>
              {error}
            </AppText>
          </View>
        ) : null}
        {footer}
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), backgroundColor: c.background }}>
        <Button label={cta} onPress={onSubmit} disabled={!canSubmit} loading={loading} fullWidth />
      </View>
    </KeyboardAvoidingView>
  );
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
