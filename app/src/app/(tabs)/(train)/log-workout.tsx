import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { TextField } from '@/components/text-field';
import { confirm } from '@/lib/confirm';
import { leaveLogger } from '@/lib/nav';
import { num } from '@/lib/format';
import { weekKey } from '@/lib/progress';
import { isTrainingQuest } from '@/lib/quests';
import { useGame } from '@/store/game';
import { useLogs, visible, type Exercise } from '@/store/logs';
import { toastSaved } from '@/store/toast';
import { space, useTheme } from '@/theme';

const COMMON = ['Squat', 'Bench press', 'Deadlift', 'Overhead press', 'Barbell row', 'Pull-up', 'Push-up', 'Lunge', 'Plank', 'Run'];

type Row = { name: string; sets: string; reps: string; kg: string };
const blank = (name = ''): Row => ({ name, sets: '3', reps: '10', kg: '' });

export default function LogWorkout() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const autoComplete = useGame((s) => s.autoComplete);
  const add = useLogs((s) => s.add);
  const updateLog = useLogs((s) => s.update);
  const remove = useLogs((s) => s.remove);
  // With an id this screen edits that workout; without one it logs a new one.
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const existing = useLogs((s) => (id ? s.workouts[id] : undefined));
  const editing = !!existing && !existing.deleted;
  const doneThisWeek = useLogs((s) => visible(s.workouts).filter((w) => weekKey(new Date(w.at)) === weekKey()).length);
  const split = plan?.training.split ?? ['Workout'];
  const [title, setTitle] = useState(existing?.title ?? split[doneThisWeek % split.length] ?? 'Workout');
  const [rows, setRows] = useState<Row[]>(
    existing?.exercises.length ? existing.exercises.map((e) => ({ name: e.name, sets: String(e.sets), reps: String(e.reps), kg: e.weightKg ? String(e.weightKg) : '' })) : [blank()],
  );

  const update = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const valid = rows.filter((r) => r.name.trim() && num(r.sets) > 0);

  if (id && !editing) {
    return (
      <FormScreen title="Workout not found" body="It was deleted, maybe on another phone." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={editing ? 'Edit workout' : 'What did you train?'}
      cta={`${editing ? 'Save changes' : 'Save workout'}${valid.length ? ` · ${valid.length} exercise${valid.length > 1 ? 's' : ''}` : ''}`}
      canSubmit={title.trim().length > 0 && valid.length > 0}
      onSubmit={() => {
        const exercises: Exercise[] = valid.map((r) => ({ name: r.name.trim(), sets: num(r.sets), reps: num(r.reps), weightKg: num(r.kg) }));
        if (editing) {
          updateLog('workouts', existing.id, { title: title.trim(), exercises });
          toastSaved('Workout updated', null);
        } else {
          add('workouts', { title: title.trim(), exercises });
          toastSaved('Workout saved', autoComplete(isTrainingQuest));
        }
        leaveLogger(from);
      }}
      footer={
        editing ? (
          <Button
            label="Delete this workout"
            variant="danger"
            icon="delete"
            onPress={() =>
              confirm('Delete this workout?', `${existing.title} · ${existing.exercises.length} exercises. It is removed from this phone and your other devices.`, 'Delete', () => {
                router.back();
                remove('workouts', existing.id);
              })
            }
          />
        ) : undefined
      }>
      {editing ? <Stack.Screen options={{ title: 'Edit workout' }} /> : null}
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
