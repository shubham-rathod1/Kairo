import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { useStepNext } from '@/components/step-flow';
import { StepScreen } from '@/components/step-screen';
import { TextField } from '@/components/text-field';
import { useGame } from '@/store/game';
import { space } from '@/theme';

const SUGGESTED = [
  'Meditate 10 min',
  'Drink 3L water',
  'Sleep by 11 pm',
  'No phone first hour',
  '10k steps',
  'Journal',
  'Cold shower',
  'No junk food',
  'Learn a skill 30 min',
  'Gratitude list',
];

export default function Habits() {
  const next = useStepNext();
  const draft = useGame((s) => s.draft);
  const setDraft = useGame((s) => s.setDraft);
  const [picked, setPicked] = useState<string[]>(draft.wantedHabits ?? []);
  const [custom, setCustom] = useState('');

  const toggle = (h: string) => setPicked((p) => (p.includes(h) ? p.filter((x) => x !== h) : [...p, h]));
  const extras = picked.filter((h) => !SUGGESTED.includes(h));
  const addCustom = () => {
    const h = custom.trim();
    if (h && !picked.includes(h)) setPicked((p) => [...p, h]);
    setCustom('');
  };

  return (
    <StepScreen
      step={5}
      title="Habits to build"
      body="Each one becomes a daily quest. Start with two or three; you can add more as you level up."
      canContinue
      cta={picked.length ? `Continue with ${picked.length}` : 'Skip for now'}
      onContinue={() => {
        setDraft({ wantedHabits: picked });
        return next('/onboarding/dreams');
      }}>
      <ChipGroup>
        {[...SUGGESTED, ...extras].map((h) => (
          <Chip key={h} label={h} selected={picked.includes(h)} onPress={() => toggle(h)} />
        ))}
      </ChipGroup>
      <View style={{ gap: space.md }}>
        <AppText variant="labelSmall" color="onSurfaceVariant">
          Add your own
        </AppText>
        <TextField label="Habit" value={custom} onChangeText={setCustom} onSubmitEditing={addCustom} returnKeyType="done" />
        <Button label="Add habit" variant="tonal" icon="add" onPress={addCustom} disabled={!custom.trim()} />
      </View>
    </StepScreen>
  );
}
