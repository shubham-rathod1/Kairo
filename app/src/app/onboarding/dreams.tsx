import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chip, ChipGroup } from '@/components/chip';
import { useStepEditing } from '@/components/step-flow';
import { StepScreen } from '@/components/step-screen';
import { TextField } from '@/components/text-field';
import { useGame } from '@/store/game';
import { space } from '@/theme';

const IDEAS = ['Build a business', 'Get shredded', 'Financial freedom', 'Run a marathon', 'Buy a home', 'Master a skill', 'Travel the world'];
const MAX = 3;

export default function Dreams() {
  const draft = useGame((s) => s.draft);
  const setDraft = useGame((s) => s.setDraft);
  const finish = useGame((s) => s.finishOnboarding);
  const saveEdit = useGame((s) => s.savePlanEdit);
  const editing = useStepEditing();
  const initial = draft.dreams ?? [];
  const [dreams, setDreams] = useState<string[]>([initial[0] ?? '', initial[1] ?? '', initial[2] ?? '']);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const filled = dreams.map((d) => d.trim()).filter(Boolean);
  const setAt = (i: number, v: string) => setDreams((d) => d.map((x, j) => (j === i ? v : x)));
  const applyIdea = (idea: string) => {
    const slot = dreams.findIndex((d) => !d.trim());
    if (slot >= 0 && !filled.includes(idea)) setAt(slot, idea);
  };

  return (
    <StepScreen
      step={6}
      title="What are you chasing?"
      body="Name up to three dreams. Kairo breaks each one into milestones you can actually hit."
      cta="Build my path"
      loading={saving}
      canContinue={filled.length > 0}
      onContinue={async () => {
        setSaving(true);
        setDraft({ dreams: filled });
        const res = editing ? await saveEdit() : await finish();
        setSaving(false);
        if (!res.ok) setError(res.error);
        else if (editing) router.back();
        else router.replace('/onboarding/reveal');
      }}>
      <View style={{ gap: space.md }}>
        {Array.from({ length: MAX }, (_, i) => (
          <TextField key={i} label={i === 0 ? 'Main dream' : `Dream ${i + 1} (optional)`} value={dreams[i]} onChangeText={(v) => setAt(i, v)} autoCapitalize="sentences" />
        ))}
      </View>
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Need ideas?
      </AppText>
      <ChipGroup>
        {IDEAS.map((idea) => (
          <Chip key={idea} label={idea} selected={filled.includes(idea)} onPress={() => applyIdea(idea)} />
        ))}
      </ChipGroup>
      {error ? (
        <AppText color="error" variant="bodySmall">
          {error}
        </AppText>
      ) : null}
    </StepScreen>
  );
}
