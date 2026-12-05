import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { useBottomBarPadding } from '@/lib/use-keyboard';
import { space, useTheme } from '@/theme';

type Props = {
  title: string;
  body?: string;
  children: ReactNode;
  cta: string;
  canSubmit: boolean;
  /** May return a promise: the button shows a spinner and ignores taps until it settles. */
  onSubmit: () => void | Promise<unknown>;
  loading?: boolean;
  error?: string;
  footer?: ReactNode;
  /** A red button for actions that destroy data. */
  destructive?: boolean;
  /**
   * What is missing while canSubmit is false, e.g. "Enter an amount". With it the button stays
   * tappable (dimmed) and a tap says this, instead of a dead button that seems broken.
   */
  missing?: string;
};

/** Form layout: headline, fields, inline error, primary action pinned above the keyboard. */
export function FormScreen({ title, body, children, cta, canSubmit, onSubmit, loading, error, footer, destructive, missing }: Props) {
  const c = useTheme();
  const bottom = useBottomBarPadding(space.lg, space.md);
  const [pending, setPending] = useState(false);
  const [hint, setHint] = useState<string>();
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  const submit = () => {
    if (!canSubmit) {
      if (missing) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        setHint(missing);
      }
      return;
    }
    // One submit at a time: a second tap while the first is still saving does nothing.
    if (busy.current) return;
    setHint(undefined);
    busy.current = true;
    let result: void | Promise<unknown>;
    try {
      result = onSubmit();
    } catch (e) {
      busy.current = false;
      throw e;
    }
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      setPending(true);
      void (result as Promise<unknown>)
        .catch(() => {})
        .finally(() => {
          busy.current = false;
          if (mounted.current) setPending(false);
        });
    } else {
      // Most saves are instant and leave the screen; this only stops a double tap saving twice.
      setTimeout(() => {
        busy.current = false;
      }, 700);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined} enabled={process.env.EXPO_OS === 'ios'}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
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
      <View style={{ gap: space.sm, paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: bottom, backgroundColor: c.background }}>
        {hint && !canSubmit ? (
          <AppText variant="bodySmall" color="error" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
            {hint}
          </AppText>
        ) : null}
        <Button
          label={cta}
          onPress={submit}
          variant={destructive ? 'danger' : 'filled'}
          disabled={!canSubmit && !missing}
          dimmed={!canSubmit && !!missing}
          loading={loading || pending}
          fullWidth
        />
      </View>
    </KeyboardAvoidingView>
  );
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
