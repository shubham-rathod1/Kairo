import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/button';
import { BigNumber, InfoRow } from '@/components/info-row';
import { EmptyRow, LogRow } from '@/components/log-row';
import { Section, Surface } from '@/components/section';
import { dayLabel } from '@/lib/format';
import { weekKey } from '@/lib/progress';
import { useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { space } from '@/theme';

export default function TrainScreen() {
  const plan = useGame((s) => s.plan);
  const level = useGame((s) => s.profile?.trainingLevel);
  const table = useLogs((s) => s.workouts);
  const remove = useLogs((s) => s.remove);
  if (!plan) return null;

  const workouts = visible(table);
  const thisWeek = workouts.filter((w) => weekKey(new Date(w.at)) === weekKey()).length;
  const nextDay = plan.training.split[thisWeek % plan.training.split.length];

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl, paddingBottom: space.xxxl }}>
      <Surface>
        <View style={{ gap: space.lg }}>
          <BigNumber label="This week" value={`${thisWeek} / ${plan.training.daysPerWeek}`} hint={`Next up: ${nextDay} · ${level ?? 'your'} level`} />
          <Button label="Log workout" icon="add" onPress={() => router.push('/log-workout')} />
        </View>
      </Surface>

      <Section title="Recent workouts">
        <Surface padded={false}>
          {workouts.length === 0 ? <EmptyRow text="No workouts yet. Log your first one to earn Strength XP." /> : null}
          {workouts.slice(0, 20).map((w, i) => {
            const sets = w.exercises.reduce((n, e) => n + e.sets, 0);
            const volume = w.exercises.reduce((n, e) => n + e.sets * e.reps * e.weightKg, 0);
            return (
              <LogRow
                key={w.id}
                icon="train"
                title={w.title}
                body={`${dayLabel(w.day)} · ${w.exercises.length} exercises · ${sets} sets`}
                value={volume ? `${Math.round(volume).toLocaleString()} kg` : undefined}
                onDelete={() => remove('workouts', w.id)}
                divider={i > 0}
              />
            );
          })}
        </Surface>
      </Section>

      <Section title="Your split">
        <Surface padded={false}>
          {plan.training.split.map((day, i) => (
            <InfoRow key={`${day}-${i}`} icon={day.toLowerCase().includes('walk') ? 'run' : 'train'} title={`Day ${i + 1}`} body={day} divider={i > 0} />
          ))}
        </Surface>
      </Section>
    </ScrollView>
  );
}
