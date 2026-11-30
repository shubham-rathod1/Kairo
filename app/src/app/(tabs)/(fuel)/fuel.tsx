import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { AskKairoButton } from '@/components/ask-kairo-button';
import { Pill, Row, RoundAction, StatTile } from '@/components/bits';
import { Button } from '@/components/button';
import { InfoRow } from '@/components/info-row';
import { ShowMore } from '@/components/fold';
import { EmptyRow, LogRow } from '@/components/log-row';
import { confirm } from '@/lib/confirm';
import { ProgressRing } from '@/components/progress-ring';
import { TabScreen } from '@/components/screen';
import { TabHint } from '@/components/tab-hint';
import { WaterTile } from '@/components/water-tile';
import { Section, Surface } from '@/components/section';
import { PAGE } from '@/lib/list-view';
import { dayKey } from '@/lib/progress';
import { useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { STAT_COLORS, alpha, space, useTheme } from '@/theme';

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

const GREEN = STAT_COLORS.vitality;

export default function FuelScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const table = useLogs((s) => s.meals);
  const remove = useLogs((s) => s.remove);
  const [shown, setShown] = useState(6);
  if (!plan) return null;

  const today = visible(table).filter((m) => m.day === dayKey());
  const protein = today.reduce((n, m) => n + m.proteinG, 0);
  const calories = today.reduce((n, m) => n + m.calories, 0);
  const target = plan.diet.dailyProteinG;
  const hit = !!target && protein >= target;
  const logMeal = () => router.push('/log-meal');

  return (
    <TabScreen eyebrow={DIET_LABEL[plan.diet.style] ?? plan.diet.style} title="Fuel" glow={GREEN} accessory={<RoundAction icon="add" label="Log meal" onPress={logMeal} colors={[GREEN, c.secondary]} />}>
      <TabHint tab="fuel" />
      <AskKairoButton topic="fuel" />

      <Surface tint={alpha(GREEN, 0.13)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xl }}>
          <ProgressRing progress={target ? protein / target : 0} size={120} stroke={11} colors={[GREEN, c.secondary]}>
            <AppText variant="displaySmall">{protein}</AppText>
            <AppText variant="labelSmall" color="onSurfaceVariant" style={{ fontSize: 9.5 }}>
              g protein
            </AppText>
          </ProgressRing>
          <View style={{ flex: 1, gap: space.sm }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              Protein today
            </AppText>
            <AppText variant="title">{target ? (hit ? 'Target hit' : `${target - protein} g to go`) : 'No target yet'}</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {target ? `Goal ${target} g a day` : 'Add your weight in your plan to get one.'}
            </AppText>
            {hit ? <Pill label="Quest cleared" color={GREEN} icon="check" /> : null}
          </View>
        </View>
        <View style={{ marginTop: space.lg }}>
          <Button label="Log a meal" icon="forward" fullWidth onPress={logMeal} colors={[GREEN, c.secondary]} />
        </View>
      </Surface>

      <Row>
        <StatTile label="Calories" value={calories.toLocaleString()} unit="kcal" hint={`${today.length} meal${today.length === 1 ? '' : 's'} logged`} icon="flame" color={c.tertiary} />
        <WaterTile />
      </Row>

      <Section title="Today's meals">
        <Surface padded={false}>
          {today.length === 0 ? <EmptyRow icon="fuel" text="Nothing logged yet today. Every meal moves your Vitality." /> : null}
          {today.slice(0, shown).map((m, i) => (
            <LogRow
              key={m.id}
              icon="fuel" tint={GREEN} title={m.name} body={`${m.calories} kcal`} value={`${m.proteinG} g`} onPress={() => router.push({ pathname: '/log-meal', params: { id: m.id } })}
              onDelete={() => confirm('Delete this meal?', `${m.name} · ${m.proteinG} g protein. Today's totals update straight away.`, 'Delete', () => remove('meals', m.id))}
              divider={i > 0}
            />
          ))}
        </Surface>
        <ShowMore total={today.length} shown={Math.min(shown, today.length)} onMore={() => setShown((n) => n + PAGE)} />
      </Section>

      <Section title="How to hit it">
        <Surface padded={false}>
          {plan.diet.notes.map((n, i) => (
            <InfoRow key={n} icon="spark" tint={GREEN} title={n} divider={i > 0} />
          ))}
        </Surface>
      </Section>
    </TabScreen>
  );
}
