import { useState } from 'react';
import { View } from 'react-native';

import type { IconName } from '@/components/icon';
import { OptionRow } from '@/components/option-row';
import { useStepNext } from '@/components/step-flow';
import { StepScreen } from '@/components/step-screen';
import { TextField } from '@/components/text-field';
import type { Profile } from '@/lib/plan/types';
import { useGame } from '@/store/game';
import { space } from '@/theme';
import { decimalInput } from '@/lib/numbers';

const LEVELS: { id: Profile['trainingLevel']; title: string; body: string; icon: IconName }[] = [
  { id: 'none', title: 'Just starting', body: 'Little or no training yet', icon: 'person' },
  { id: 'beginner', title: 'Beginner', body: 'Under a year of regular training', icon: 'run' },
  { id: 'intermediate', title: 'Intermediate', body: '1 to 3 years, know the main lifts', icon: 'train' },
  { id: 'advanced', title: 'Advanced', body: '3+ years, follow a structured split', icon: 'trophy' },
];

export default function Body() {
  const next = useStepNext();
  const draft = useGame((s) => s.draft);
  const setDraft = useGame((s) => s.setDraft);
  const [height, setHeight] = useState(draft.heightCm ? String(draft.heightCm) : '');
  const [weight, setWeight] = useState(draft.weightKg ? String(draft.weightKg) : '');
  const [level, setLevel] = useState<Profile['trainingLevel']>(draft.trainingLevel ?? 'beginner');

  return (
    <StepScreen
      step={3}
      title="Your body"
      body="Used for your training split and protein target. Skip the numbers if you prefer."
      canContinue
      onContinue={() => {
        setDraft({ heightCm: height ? Number(height) : undefined, weightKg: weight ? Number(weight) : undefined, trainingLevel: level });
        return next('/onboarding/diet');
      }}>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <TextField label="Height" value={height} onChangeText={(t) => setHeight(t.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={3} suffix="cm" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Weight" value={weight} onChangeText={(t) => setWeight(decimalInput(t, { comma: 'decimal', places: 1 }))} keyboardType="decimal-pad" maxLength={5} suffix="kg" />
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        {LEVELS.map((l) => (
          <OptionRow key={l.id} icon={l.icon} title={l.title} body={l.body} selected={level === l.id} onPress={() => setLevel(l.id)} />
        ))}
      </View>
    </StepScreen>
  );
}
