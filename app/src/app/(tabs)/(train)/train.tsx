import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { AskKairoButton } from '@/components/ask-kairo-button';
import { IconTile, Pill, Row, RoundAction, StatTile } from '@/components/bits';
import { Button } from '@/components/button';
import { ShowMore } from '@/components/fold';
import { EmptyRow, LogRow } from '@/components/log-row';
import { confirm } from '@/lib/confirm';
import { ProgressRing } from '@/components/progress-ring';
import { TabScreen } from '@/components/screen';
import { TabHint } from '@/components/tab-hint';
import { Section, Surface } from '@/components/section';
import { dayLabel } from '@/lib/format';
import { PAGE } from '@/lib/list-view';
import { weekKey } from '@/lib/progress';
import { useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { HERO, STAT_COLORS, alpha, radius, space, useTheme } from '@/theme';

const RED = STAT_COLORS.strength;

export default function TrainScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const level = useGame((s) => s.profile?.trainingLevel);
  const table = useLogs((s) => s.workouts);
  const remove = useLogs((s) => s.remove);
  const [shown, setShown] = useState(5);
  if (!plan) return null;

  const workouts = visible(table);
  const week = workouts.filter((w) => weekKey(new Date(w.at)) === weekKey());
  const thisWeek = week.length;
  const target = plan.training.daysPerWeek;
  const split = plan.training.split;
  const nextIndex = thisWeek % split.length;
  const volumeOf = (w: (typeof workouts)[number]) => w.exercises.reduce((n, e) => n + e.sets * e.reps * e.weightKg, 0);
  const weekVolume = week.reduce((n, w) => n + volumeOf(w), 0);
  const weekSets = week.reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets, 0), 0);
  const logWorkout = () => router.push('/log-workout');

  return (
    <TabScreen eyebrow={`${level ?? 'Your'} level · ${target} days a week`} title="Train" glow={RED} accessory={<RoundAction icon="add" label="Log workout" onPress={logWorkout} colors={HERO.train} />}>
      <TabHint tab="train" />
      <AskKairoButton topic="train" />

      <Surface tint={alpha(RED, 0.14)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xl }}>
          <ProgressRing progress={target ? thisWeek / target : 0} size={112} stroke={10} colors={HERO.train}>
            <AppText variant="displaySmall">
              {thisWeek}
              <AppText variant="title" color="onSurfaceVariant">
                /{target}
              </AppText>
            </AppText>
            <AppText variant="labelSmall" color="onSurfaceVariant" style={{ fontSize: 9.5 }}>
              This week
            </AppText>
          </ProgressRing>
          <View style={{ flex: 1, gap: space.sm }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              Next up
            </AppText>
            <AppText variant="headline" numberOfLines={2}>
              {split[nextIndex]}
            </AppText>
            <Pill label={`Day ${nextIndex + 1} of ${split.length}`} color={RED} icon="train" />
          </View>
        </View>
        <View style={{ marginTop: space.lg }}>
          <Button label="Start logging" icon="forward" fullWidth onPress={logWorkout} colors={HERO.train} />
        </View>
      </Surface>

      <Row>
        <StatTile label="Volume" value={weekVolume >= 1000 ? `${(weekVolume / 1000).toFixed(1)}k` : `${Math.round(weekVolume)}`} unit="kg" hint="Lifted this week" icon="trophy" color={c.tertiary} />
        <StatTile label="Sets" value={`${weekSets}`} hint={workouts.length ? `${workouts.length} session${workouts.length === 1 ? '' : 's'} all time` : 'Your first session counts'} icon="bolt" color={c.secondary} />
      </Row>

      <Section title="Your split">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.xxs }} style={{ marginHorizontal: -space.lg }}>
          <View style={{ width: space.lg - space.xxs }} />
          {split.map((day, i) => {
            const next = i === nextIndex;
            return (
              <View
                key={`${day}-${i}`}
                style={{
                  width: 132,
                  padding: space.md,
                  gap: space.md,
                  borderRadius: radius.lg,
                  borderCurve: 'continuous',
                  borderWidth: 1,
                  borderColor: next ? alpha(RED, 0.6) : c.hairline,
                  backgroundColor: next ? alpha(RED, 0.12) : c.surfaceContainer,
                }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <AppText variant="labelSmall" style={{ color: next ? RED : c.onSurfaceVariant }}>
                    Day {i + 1}
                  </AppText>
                  {next ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: RED }} /> : null}
                </View>
                <IconTile icon={day.toLowerCase().includes('walk') || day.toLowerCase().includes('cardio') ? 'run' : 'train'} color={next ? RED : c.onSurfaceVariant} size={36} />
                <AppText variant="titleSmall" numberOfLines={2}>
                  {day}
                </AppText>
              </View>
            );
          })}
          <View style={{ width: space.lg - space.xxs }} />
        </ScrollView>
      </Section>

      <Section title="Recent workouts">
        <Surface padded={false}>
          {workouts.length === 0 ? <EmptyRow icon="train" text="No workouts yet. Log your first one to earn Strength XP." /> : null}
          {workouts.slice(0, shown).map((w, i) => {
            const sets = w.exercises.reduce((n, e) => n + e.sets, 0);
            const volume = volumeOf(w);
            return (
              <LogRow
                key={w.id}
                icon="train"
                tint={RED}
                title={w.title}
                body={`${dayLabel(w.day)} · ${w.exercises.length} exercises · ${sets} sets`}
                value={volume ? `${Math.round(volume).toLocaleString()} kg` : undefined}
                onPress={() => router.push({ pathname: '/log-workout', params: { id: w.id } })}
                onDelete={() => confirm('Delete this workout?', `${w.title} · ${w.exercises.length} exercises. Your weekly count and volume update straight away.`, 'Delete', () => remove('workouts', w.id))}
                divider={i > 0}
              />
            );
          })}
        </Surface>
        <ShowMore total={workouts.length} shown={Math.min(shown, workouts.length)} onMore={() => setShown((n) => n + PAGE)} />
      </Section>
    </TabScreen>
  );
}
