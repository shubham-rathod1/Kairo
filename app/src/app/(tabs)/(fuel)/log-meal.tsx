import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { confirm } from '@/lib/confirm';
import { leaveLogger } from '@/lib/nav';
import { foodsFor } from '@/lib/foods';
import { num } from '@/lib/format';
import { dayKey } from '@/lib/progress';
import { isProteinQuest } from '@/lib/quests';
import { useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { toastSaved } from '@/store/toast';
import { space } from '@/theme';

export default function LogMeal() {
  const diet = useGame((s) => s.profile?.diet ?? 'any');
  const target = useGame((s) => s.plan?.diet.dailyProteinG ?? null);
  const autoComplete = useGame((s) => s.autoComplete);
  const add = useLogs((s) => s.add);
  const update = useLogs((s) => s.update);
  const remove = useLogs((s) => s.remove);
  // With an id this screen edits that meal; without one it logs a new one.
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const existing = useLogs((s) => (id ? s.meals[id] : undefined));
  const editing = !!existing && !existing.deleted;
  const [name, setName] = useState(existing?.name ?? '');
  const [protein, setProtein] = useState(existing ? String(existing.proteinG) : '');
  const [calories, setCalories] = useState(existing ? String(existing.calories) : '');

  if (id && !editing) {
    return (
      <FormScreen title="Meal not found" body="It was deleted, maybe on another phone." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={editing ? 'Edit meal' : 'What did you eat?'}
      body={editing ? "Today's protein and calories use the new numbers as soon as you save." : 'Pick a common portion or type your own.'}
      cta={editing ? 'Save changes' : 'Save meal'}
      canSubmit={name.trim().length > 0}
      footer={
        editing ? (
          <Button
            label="Delete this meal"
            variant="danger"
            icon="delete"
            onPress={() =>
              confirm('Delete this meal?', `${existing.name} · ${existing.proteinG} g protein. It is removed from this phone and your other devices.`, 'Delete', () => {
                router.back();
                remove('meals', existing.id);
              })
            }
          />
        ) : undefined
      }
      onSubmit={() => {
        const data = { name: name.trim(), proteinG: Math.round(num(protein)), calories: Math.round(num(calories)) };
        if (editing) update('meals', existing.id, data);
        else add('meals', data);
        const today = visible(useLogs.getState().meals).filter((m) => m.day === dayKey());
        const cleared = target && today.reduce((n, m) => n + m.proteinG, 0) >= target ? autoComplete(isProteinQuest) : null;
        toastSaved(editing ? 'Meal updated' : 'Meal saved', cleared);
        leaveLogger(from);
      }}>
      {editing ? <Stack.Screen options={{ title: 'Edit meal' }} /> : null}
      <ChipGroup>
        {foodsFor(diet).map((f) => (
          <Chip
            key={f.name}
            label={f.name}
            selected={name === f.name}
            onPress={() => {
              setName(f.name);
              setProtein(String(f.proteinG));
              setCalories(String(f.calories));
            }}
          />
        ))}
      </ChipGroup>
      <TextField label="Meal" value={name} onChangeText={setName} autoCapitalize="sentences" />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <TextField label="Protein" value={protein} onChangeText={(v) => setProtein(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" maxLength={4} suffix="g" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Calories" value={calories} onChangeText={(v) => setCalories(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={5} suffix="kcal" />
        </View>
      </View>
      <AppText variant="bodySmall" color="onSurfaceVariant">
        Hitting your daily protein target completes the protein quest automatically.
      </AppText>
    </FormScreen>
  );
}
