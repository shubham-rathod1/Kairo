import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChatIconButton } from '@/components/chat-button';
import { Button } from '@/components/button';
import { InfoRow } from '@/components/info-row';
import { ShowMore } from '@/components/fold';
import { EmptyRow } from '@/components/log-row';
import { CountRow } from '@/components/count-row';
import { ProgressRing } from '@/components/progress-ring';
import { TabScreen } from '@/components/screen';
import { TabHint } from '@/components/tab-hint';
import { WaterTile } from '@/components/water-tile';
import { PhotoHero, Section, Surface } from '@/components/section';
import { PHOTOS } from '@/lib/photos';
import { PAGE } from '@/lib/list-view';
import { useGame } from '@/store/game';
import { countLess, countMore } from '@/lib/log-entry';
import { qtyOf } from '@/lib/repeat';
import { useLogs, visible } from '@/store/logs';
import { toastSaved, toastUndo } from '@/store/toast';
import { STAT_COLORS, alpha, space, useTheme } from '@/theme';
import { useDayKey } from '@/lib/use-day';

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
  const restore = useLogs((s) => s.restore);
  const [shown, setShown] = useState(6);
  const day = useDayKey();
  if (!plan) return null;

  const today = visible(table).filter((m) => m.day === day);
  const protein = today.reduce((n, m) => n + m.proteinG, 0);
  const calories = today.reduce((n, m) => n + m.calories, 0);
  const target = plan.diet.dailyProteinG;
  const hit = !!target && protein >= target;
  const logMeal = () => router.push('/log-meal');

  return (
    <TabScreen eyebrow={DIET_LABEL[plan.diet.style] ?? plan.diet.style} title="Fuel" accessory={<ChatIconButton />}>
      <TabHint tab="fuel" />

      <PhotoHero source={PHOTOS.bowl} height={280}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xl }}>
          {/* A dark disc under the ring keeps the numbers readable on any photo. */}
          <View style={{ width: 136, height: 136, borderRadius: 68, alignItems: 'center', justifyContent: 'center', backgroundColor: c.photoScrim }}>
          <ProgressRing progress={target ? protein / target : 0} size={124} stroke={13} colors={[c.accent, c.accent]} track={alpha(c.onPhoto, 0.24)}>
            <AppText variant="displaySmall" style={{ color: c.onPhoto, fontSize: 34, lineHeight: 40 }}>
              {protein}
            </AppText>
            <AppText variant="bodySmall" style={{ color: c.onPhoto, fontSize: 12 }}>
              {target ? `of ${target} g` : 'g protein'}
            </AppText>
          </ProgressRing>
          </View>
          <View style={{ flex: 1, gap: space.sm }}>
            <AppText variant="labelSmall" style={{ color: c.onPhoto }}>
              Protein today
            </AppText>
            <AppText variant="headline" style={{ color: c.onPhoto, fontSize: 24, lineHeight: 30 }}>
              {target ? (hit ? 'Target hit' : `${target - protein} g to go`) : 'No target yet'}
            </AppText>
            {target ? (
              <AppText variant="bodySmall" style={{ color: c.onPhoto }}>
                {`${calories.toLocaleString()} kcal from ${today.length} meal${today.length === 1 ? '' : 's'}`}
              </AppText>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/plan/[section]', params: { section: 'body' } })} hitSlop={8}>
                <AppText variant="bodySmall" style={{ color: c.onPhoto, textDecorationLine: 'underline' }}>
                  Add your weight to get one
                </AppText>
              </Pressable>
            )}
          </View>
        </View>
        <Button label="Log a meal" fullWidth onPress={logMeal} tone={{ bg: c.onPhoto, fg: c.photoInk }} />
      </PhotoHero>

      <WaterTile />

      <Section title="Today's meals">
        <Surface padded={false}>
          {today.length === 0 ? <EmptyRow icon="fuel" text="Nothing logged yet today. Every meal moves your Vitality." /> : null}
          {today.slice(0, shown).map((m, i) => (
            <CountRow
              key={m.id}
              icon="fuel"
              unit="serving"
              tint={GREEN}
              title={m.name}
              body={`${m.calories.toLocaleString()} kcal · ${m.proteinG} g protein`}
              qty={qtyOf(m)}
              divider={i > 0}
              onPress={() => router.push({ pathname: '/log-meal', params: { id: m.id } })}
              onAdd={() => {
                // Silent like before; only a quest it clears (protein target reached) gets a toast.
                const r = countMore('meals', m.id);
                if (r.cleared) toastSaved(`${m.name} ×${r.qty}`, r.cleared);
              }}
              onLess={() => countLess('meals', m.id)}
              onDelete={() => {
                remove('meals', m.id);
                toastUndo(`${m.name} deleted`, () => restore('meals', m.id));
              }}
            />
          ))}
        </Surface>
        <ShowMore total={today.length} shown={Math.min(shown, today.length)} onMore={() => setShown((n) => n + PAGE)} />
        {today.length ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Swipe left on a meal to delete it. At 1, the minus becomes a bin.
          </AppText>
        ) : null}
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
