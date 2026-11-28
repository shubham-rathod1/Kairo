import { Redirect, Stack, useLocalSearchParams } from 'expo-router';

import { StepEditContext } from '@/components/step-flow';
import Body from '@/app/onboarding/body';
import Diet from '@/app/onboarding/diet';
import Dreams from '@/app/onboarding/dreams';
import Habits from '@/app/onboarding/habits';
import Identity from '@/app/onboarding/identity';
import Money from '@/app/onboarding/money';
import { PLAN_SECTIONS, type PlanSection } from '@/lib/plan-sections';

const STEPS: Record<PlanSection, () => React.ReactNode> = { you: Identity, money: Money, body: Body, diet: Diet, habits: Habits, dreams: Dreams };

/** One onboarding step, prefilled with the current answers; its button saves and rebuilds the plan. */
export default function EditPlanSection() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const meta = PLAN_SECTIONS.find((s) => s.id === section);
  if (!meta) return <Redirect href="/plan" />;
  const Step = STEPS[meta.id];
  return (
    <StepEditContext.Provider value>
      <Stack.Screen options={{ title: meta.title }} />
      <Step />
    </StepEditContext.Provider>
  );
}
