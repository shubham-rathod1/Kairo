import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { TextField } from '@/components/text-field';
import { num } from '@/lib/format';
import { weekKey } from '@/lib/progress';
import { useGame } from '@/store/game';
import { useLogs, visible, type Exercise } from '@/store/logs';
import { space, useTheme } from '@/theme';

const COMMON = ['Squat', 'Bench press', 'Deadlift', 'Overhead press', 'Barbell row', 'Pull-up', 'Push-up', 'Lunge', 'Plank', 'Run'];

type Row = { name: string; sets: string; reps: string; kg: string };
const blank = (name = ''): Row => ({ name, sets: '3', reps: '10', kg: '' });

export default function LogWorkout() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const autoComplete = useGame((s) => s.autoComplete);
  const add = useLogs((s) => s.add);
  const doneThisWeek = useLogs((s) => visible(s.workouts).filter((w) => weekKey(new Date(w.at)) === weekKey()).length);
  const split = plan?.training.split ?? ['Workout'];
  const [title, setTitle] = useState(split[doneThisWeek % split.length] ?? 'Workout');
  const [rows, setRows] = useState<Row[]>([blank()]);

  const update = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const valid = rows.filter((r) => r.name.trim() && num(r.sets) > 0);

  return (
    <FormScreen
      title="What did you train?"
      cta={`Save workout${valid.length ? ` · ${valid.length} exercise${valid.length > 1 ? 's' : ''}` : ''}`}
      canSubmit={title.trim().length > 0 && valid.length > 0}
      onSubmit={() => {
        const exercises: Exercise[] = valid.map((r) => ({ name: r.name.trim(), sets: num(r.sets), reps: num(r.reps), weightKg: num(r.kg) }));
        add('workouts', { title: title.trim(), exercises });
        autoComplete((q) => q.stat === 'strength' && q.title.startsWith('Training'));
        router.back();
      }}>
      <TextField label="Session name" value={title} onChangeText={setTitle} />
      {rows.map((r, i) => (
        <Surface key={i} tone="surfaceContainerLow">
          <View style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <AppText variant="labelSmall" color="onSurfaceVariant">
                Exercise {i + 1}
              </AppText>
              {rows.length > 1 ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove exercise ${i + 1}`} hitSlop={8} onPress={() => setRows((x) => x.filter((_, j) => j !== i))}>
                  <Icon name="close" size={20} color={c.onSurfaceVariant} />
                </Pressable>
              ) : null}
            </View>
            <TextField label="Exercise" value={r.name} onChangeText={(v) => update(i, { name: v })} autoCapitalize="words" />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <TextField label="Sets" value={r.sets} onChangeText={(v) => update(i, { sets: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={2} />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Reps" value={r.reps} onChangeText={(v) => update(i, { reps: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={3} />
              </View>
              <View style={{ flex: 1.2 }}>
                <TextField label="Weight" value={r.kg} onChangeText={(v) => update(i, { kg: v.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" maxLength={6} suffix="kg" />
              </View>
            </View>
          </View>
        </Surface>
      ))}
      <Button label="Add exercise" variant="tonal" icon="add" onPress={() => setRows((r) => [...r, blank()])} />
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Quick add
      </AppText>
      <ChipGroup>
        {COMMON.map((name) => (
          <Chip
            key={name}
            label={name}
            selected={rows.some((r) => r.name === name)}
            onPress={() =>
              setRows((r) => {
                if (r.some((x) => x.name === name)) return r.filter((x) => x.name !== name).concat(r.length === 1 ? [blank()] : []);
                const empty = r.findIndex((x) => !x.name.trim());
                return empty >= 0 ? r.map((x, j) => (j === empty ? { ...x, name } : x)) : [...r, blank(name)];
              })
            }
          />
        ))}
      </ChipGroup>
    </FormScreen>
  );
}
