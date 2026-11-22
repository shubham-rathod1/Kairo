import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { foodsFor } from '@/lib/foods';
import { num } from '@/lib/format';
import { dayKey } from '@/lib/progress';
import { useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { space } from '@/theme';

export default function LogMeal() {
  const diet = useGame((s) => s.profile?.diet ?? 'any');
  const target = useGame((s) => s.plan?.diet.dailyProteinG ?? null);
  const autoComplete = useGame((s) => s.autoComplete);
  const add = useLogs((s) => s.add);
  const [name, setName] = useState('');
  const [protein, setProtein] = useState('');
  const [calories, setCalories] = useState('');

  return (
    <FormScreen
      title="What did you eat?"
      body="Pick a common portion or type your own."
      cta="Save meal"
      canSubmit={name.trim().length > 0}
      onSubmit={() => {
        add('meals', { name: name.trim(), proteinG: Math.round(num(protein)), calories: Math.round(num(calories)) });
        const today = visible(useLogs.getState().meals).filter((m) => m.day === dayKey());
        if (target && today.reduce((n, m) => n + m.proteinG, 0) >= target) {
          autoComplete((q) => q.stat === 'vitality' && q.title.toLowerCase().includes('protein'));
        }
        router.back();
      }}>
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
