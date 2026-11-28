import { useState } from 'react';
import { View } from 'react-native';

import { OptionRow } from '@/components/option-row';
import { useStepNext } from '@/components/step-flow';
import { StepScreen } from '@/components/step-screen';
import type { Profile } from '@/lib/plan/types';
import { useGame } from '@/store/game';
import { space } from '@/theme';

const DIETS: { id: Profile['diet']; title: string; body: string }[] = [
  { id: 'any', title: 'No restrictions', body: 'I eat everything' },
  { id: 'vegetarian', title: 'Vegetarian', body: 'No meat, fish or eggs' },
  { id: 'eggetarian', title: 'Eggetarian', body: 'Vegetarian plus eggs' },
  { id: 'jain', title: 'Jain', body: 'Vegetarian, no root vegetables' },
  { id: 'vegan', title: 'Vegan', body: 'No animal products' },
  { id: 'halal', title: 'Halal', body: 'Halal meat only' },
  { id: 'kosher', title: 'Kosher', body: 'Kosher foods only' },
  { id: 'pescatarian', title: 'Pescatarian', body: 'Fish, no other meat' },
  { id: 'keto', title: 'Keto', body: 'Very low carb' },
];

export default function Diet() {
  const next = useStepNext();
  const draft = useGame((s) => s.draft);
  const setDraft = useGame((s) => s.setDraft);
  const [diet, setDiet] = useState<Profile['diet']>(draft.diet ?? 'any');

  return (
    <StepScreen
      step={4}
      title="How do you eat?"
      body="Every meal plan respects this. You can change it later."
      canContinue
      onContinue={() => {
        setDraft({ diet });
        return next('/onboarding/habits');
      }}>
      <View style={{ gap: space.sm }}>
        {DIETS.map((d) => (
          <OptionRow key={d.id} title={d.title} body={d.body} selected={diet === d.id} onPress={() => setDiet(d.id)} />
        ))}
      </View>
    </StepScreen>
  );
}
