import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { useStepEditing } from '@/components/step-flow';
import { useBottomBarPadding } from '@/lib/use-keyboard';
import { space, useTheme } from '@/theme';

export const STEP_COUNT = 6;

type Props = {
  step: number;
  title: string;
  body: string;
  children: ReactNode;
  cta?: string;
  canContinue: boolean;
  onContinue: () => void | Promise<void>;
  loading?: boolean;
};

/** One onboarding step: progress, question, answers, and a primary action that stays above the keyboard. */
export function StepScreen({ step, title, body, children, cta = 'Continue', canContinue, onContinue, loading }: Props) {
  const c = useTheme();
  const bottom = useBottomBarPadding(space.lg, space.md);
  // From Edit my plan: no progress bar, and the button saves.
  const editing = useStepEditing();
  const [busy, setBusy] = useState(false);
  const press = async () => {
    setBusy(true);
    try {
      await onContinue();
    } finally {
      setBusy(false);
    }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined} enabled={process.env.EXPO_OS === 'ios'}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.xxl }}>
        <View style={{ gap: space.md }}>
          {editing ? null : (
            <>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {Array.from({ length: STEP_COUNT }, (_, i) => (
                <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: c.surfaceContainerHighest }}>
                  {i < step ? <LinearGradient colors={[c.accentStart, c.accentEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} /> : null}
                </View>
              ))}
            </View>
            <AppText variant="labelSmall" color="primary" style={{ marginTop: space.sm }}>
              Step {step} of {STEP_COUNT}
            </AppText>
            </>
          )}
          <AppText variant="headline">{title}</AppText>
          <AppText color="onSurfaceVariant">{body}</AppText>
        </View>
        <View style={{ gap: space.xl }}>{children}</View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: bottom, backgroundColor: c.background }}>
        <Button label={editing ? 'Save and update my plan' : cta} onPress={() => void press()} disabled={!canContinue} loading={loading || busy} fullWidth icon={editing ? 'check' : 'forward'} />
      </View>
    </KeyboardAvoidingView>
  );
}
