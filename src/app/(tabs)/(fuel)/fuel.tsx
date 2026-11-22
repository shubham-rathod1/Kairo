import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { InfoRow } from '@/components/info-row';
import { EmptyRow, LogRow } from '@/components/log-row';
import { Section, Surface } from '@/components/section';
import { XpBar } from '@/components/xp-bar';
import { dayKey } from '@/lib/progress';
import { useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { space, useTheme } from '@/theme';

const DIET_LABEL: Record<string, string> = {
  any: 'No restrictions',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  eggetarian: 'Eggetarian',
  jain: 'Jain',
  halal: 'Halal',
  kosher: 'Kosher',
  keto: 'Keto',
  pescatarian: 'Pescatarian',
};

export default function FuelScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const table = useLogs((s) => s.meals);
  const remove = useLogs((s) => s.remove);
  if (!plan) return null;

  const today = visible(table).filter((m) => m.day === dayKey());
  const protein = today.reduce((n, m) => n + m.proteinG, 0);
  const calories = today.reduce((n, m) => n + m.calories, 0);
  const target = plan.diet.dailyProteinG;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl, paddingBottom: space.xxxl }}>
      <Surface>
        <View style={{ gap: space.lg }}>
          <View style={{ gap: space.xs }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              Protein today · {DIET_LABEL[plan.diet.style] ?? plan.diet.style}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
              <AppText variant="displaySmall">{protein} g</AppText>
              <AppText color="onSurfaceVariant">{target ? `of ${target} g` : 'add your weight for a target'}</AppText>
            </View>
          </View>
          {target ? <XpBar progress={protein / target} color={protein >= target ? c.success : c.secondary} /> : null}
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {calories.toLocaleString()} kcal logged today
          </AppText>
          <Button label="Log meal" icon="add" onPress={() => router.push('/log-meal')} />
        </View>
      </Surface>

      <Section title="Today">
        <Surface padded={false}>
          {today.length === 0 ? <EmptyRow text="Nothing logged yet today." /> : null}
          {today.map((m, i) => (
            <LogRow key={m.id} icon="fuel" title={m.name} body={`${m.calories} kcal`} value={`${m.proteinG} g`} onDelete={() => remove('meals', m.id)} divider={i > 0} />
          ))}
        </Surface>
      </Section>

      <Section title="How to hit it">
        <Surface padded={false}>
          {plan.diet.notes.map((n, i) => (
            <InfoRow key={n} icon="fuel" title={n} divider={i > 0} />
          ))}
          <InfoRow icon="water" title="Water" body="Aim for about 3 litres a day" divider />
        </Surface>
      </Section>
    </ScrollView>
  );
}
