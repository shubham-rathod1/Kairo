import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChatIconButton } from '@/components/chat-button';
import { Row, StatTile } from '@/components/bits';
import { Button } from '@/components/button';
import { ShowMore } from '@/components/fold';
import { EmptyRow, LogRow } from '@/components/log-row';
import { confirm } from '@/lib/confirm';
import { TabScreen } from '@/components/screen';
import { TabHint } from '@/components/tab-hint';
import { PhotoChip, PhotoHero, Section, Surface } from '@/components/section';
import { PHOTOS } from '@/lib/photos';
import { dayLabel } from '@/lib/format';
import { PAGE } from '@/lib/list-view';
import { weekKey } from '@/lib/progress';
import { trainedDays } from '@/lib/quests';
import { useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { alpha, STAT_COLORS, layout, radius, space, useTheme } from '@/theme';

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
  // One step along the split per training day, carried across weeks (see trainedDays).
  const nextIndex = trainedDays(workouts) % split.length;
  const weekDone = thisWeek >= target;
  const bodyweight = (w: (typeof workouts)[number]) => w.exercises.every((e) => !e.weightKg);
  const repsOf = (w: (typeof workouts)[number]) => w.exercises.reduce((n, e) => n + e.sets * e.reps, 0);
  const volumeOf = (w: (typeof workouts)[number]) => w.exercises.reduce((n, e) => n + e.sets * e.reps * e.weightKg, 0);
  const weekVolume = week.reduce((n, w) => n + volumeOf(w), 0);
  const weekSets = week.reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets, 0), 0);
  const logWorkout = () => router.push('/log-workout');

  return (
    <TabScreen eyebrow={`${level ?? 'Your'} level · ${target} days a week`} title="Train" accessory={<ChatIconButton />}>
      <TabHint tab="train" />

      <PhotoHero source={PHOTOS.barbell} height={260} top={<PhotoChip label={weekDone ? `Week done · ${thisWeek} of ${target}` : `Next up · Day ${nextIndex + 1} of ${split.length}`} />}>
        <View style={{ gap: space.sm }}>
          <AppText variant="displaySmall" numberOfLines={2} style={{ color: c.onPhoto, fontSize: 32, lineHeight: 38 }}>
            {split[nextIndex]}
          </AppText>
          <AppText variant="bodySmall" style={{ color: alpha(c.onPhoto, 0.8) }}>
            {weekDone ? 'Rest up, or log a bonus session for more Strength XP' : `${thisWeek} of ${target} sessions this week · +Strength XP`}
          </AppText>
        </View>
        <Button label={weekDone ? 'Log a bonus session' : 'Start workout'} fullWidth onPress={logWorkout} tone={{ bg: c.onPhoto, fg: c.photoInk }} />
      </PhotoHero>

      <Section title="Your split" action={<AppText variant="bodySmall" color="onSurfaceVariant">Day {nextIndex + 1} is next</AppText>}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -layout.gutter }}>
          <View style={{ width: layout.gutter - space.sm }} />
          {split.map((day, i) => {
            const next = i === nextIndex;
            return (
              <View
                key={`${day}-${i}`}
                style={{
                  width: 124,
                  padding: space.lg,
                  gap: space.md,
                  borderRadius: radius.lg,
                  borderCurve: 'continuous',
                  backgroundColor: next ? c.primary : c.surfaceContainer,
                }}>
                <AppText variant="labelSmall" style={{ color: next ? c.onPrimary : c.onSurfaceVariant }}>
                  Day {i + 1}
                </AppText>
                <AppText variant="titleSmall" numberOfLines={2} style={{ color: next ? c.onPrimary : c.onSurface }}>
                  {day}
                </AppText>
              </View>
            );
          })}
          <View style={{ width: layout.gutter - space.sm }} />
        </ScrollView>
      </Section>

      <Row>
        <StatTile label="Volume" value={weekVolume >= 1000 ? `${(weekVolume / 1000).toFixed(1)}k` : `${Math.round(weekVolume)}`} unit="kg" hint="Lifted this week" />
        <StatTile label="Sets" value={`${weekSets}`} hint={workouts.length ? `${workouts.length} session${workouts.length === 1 ? '' : 's'} all time` : 'Your first session counts'} />
      </Row>

      <Section title="Recent">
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
                value={volume ? `${Math.round(volume).toLocaleString()} kg` : bodyweight(w) && repsOf(w) ? `${repsOf(w).toLocaleString()} reps` : undefined}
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
