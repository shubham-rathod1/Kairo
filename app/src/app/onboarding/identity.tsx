import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chip, ChipGroup } from '@/components/chip';
import { useStepNext } from '@/components/step-flow';
import { StepScreen } from '@/components/step-screen';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/button';
import { confirm } from '@/lib/confirm';
import { useStepEditing } from '@/components/step-flow';
import { useAuth } from '@/store/auth';
import { useGame } from '@/store/game';

const PROFESSIONS = ['Student', 'Engineer', 'Designer', 'Founder', 'Doctor', 'Teacher', 'Sales', 'Creator', 'Freelancer'];

export default function Identity() {
  const next = useStepNext();
  const editing = useStepEditing();
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);
  const draft = useGame((s) => s.draft);
  const setDraft = useGame((s) => s.setDraft);
  const [name, setName] = useState(draft.name ?? '');
  const [age, setAge] = useState(draft.age ? String(draft.age) : '');
  const [profession, setProfession] = useState(draft.profession ?? '');

  const ageNum = Number(age);
  const ageError = age && (!Number.isInteger(ageNum) || ageNum < 18 || ageNum > 100) ? (ageNum < 18 && Number.isInteger(ageNum) ? 'Kairo is for people aged 18 and over' : 'Enter an age between 18 and 100') : undefined;
  const valid = name.trim().length > 0 && !!age && !ageError && profession.trim().length > 0;

  return (
    <StepScreen
      step={1}
      title="Who are you?"
      body="Your plan starts from where you stand today."
      canContinue={valid}
      onContinue={() => {
        setDraft({ name: name.trim(), age: ageNum, profession: profession.trim() });
        return next('/onboarding/money');
      }}>
      <TextField label="Name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" returnKeyType="next" />
      <TextField label="Age" value={age} onChangeText={(t) => setAge(t.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={3} error={ageError} />
      <TextField label="Profession" value={profession} onChangeText={setProfession} autoCapitalize="words" />
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Or pick one
      </AppText>
      <ChipGroup>
        {PROFESSIONS.map((p) => (
          <Chip key={p} label={p} selected={profession === p} onPress={() => setProfession(p)} />
        ))}
      </ChipGroup>
      {editing ? null : (
        // A way out for someone who signed up with the wrong email: nothing is saved to the account yet.
        <View style={{ alignItems: 'center', gap: 2 }}>
          {email ? (
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Signed in as {email}
            </AppText>
          ) : null}
          <Button label="Not you? Sign out" variant="text" size="sm" onPress={() => confirm('Sign out?', 'Your answers so far are not saved. You can sign in with another account.', 'Sign out', () => void signOut())} />
        </View>
      )}
    </StepScreen>
  );
}
