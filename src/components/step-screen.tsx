import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { XpBar } from '@/components/xp-bar';
import { space, useTheme } from '@/theme';

export const STEP_COUNT = 6;

type Props = {
  step: number;
  title: string;
  body: string;
  children: ReactNode;
  cta?: string;
  canContinue: boolean;
  onContinue: () => void;
  loading?: boolean;
};

/** One onboarding step: progress, question, answers, and a primary action that stays above the keyboard. */
export function StepScreen({ step, title, body, children, cta = 'Continue', canContinue, onContinue, loading }: Props) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.xxl }}>
        <View style={{ gap: space.md }}>
          <XpBar progress={step / STEP_COUNT} height={4} color={c.primary} />
          <AppText variant="labelSmall" color="primary">
            Step {step} of {STEP_COUNT}
          </AppText>
          <AppText variant="headline">{title}</AppText>
          <AppText color="onSurfaceVariant">{body}</AppText>
        </View>
        <View style={{ gap: space.xl }}>{children}</View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), backgroundColor: c.background }}>
        <Button label={cta} onPress={onContinue} disabled={!canContinue} loading={loading} fullWidth icon="forward" />
      </View>
    </KeyboardAvoidingView>
  );
}
