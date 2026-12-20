import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { QuickPicks } from '@/components/quick-picks';
import { Surface } from '@/components/section';
import { TextField } from '@/components/text-field';
import { confirm } from '@/lib/confirm';
import { leaveLogger, useBackToQuests } from '@/lib/nav';
import { num } from '@/lib/format';
import { itemKey, orderItems, searchItems } from '@/lib/items';
import { isTrainingQuest } from '@/lib/quests';
import { shownWeight, toKg, type Unit } from '@/lib/train/sets';
import { useGame, useToday } from '@/store/game';
import { useItems } from '@/store/items';
import { useLogs, visible, type Exercise } from '@/store/logs';
import { toastSaved } from '@/store/toast';
import { useTrain } from '@/store/train';
import { space, useTheme } from '@/theme';
import { decimalInput } from '@/lib/numbers';

const COMMON = ['Squat', 'Bench press', 'Deadlift', 'Overhead press', 'Barbell row', 'Pull-up', 'Push-up', 'Lunge', 'Plank', 'Run'];

/** `kg` holds the weight as typed, in the user's unit (kg or lb). */
type Row = { name: string; sets: string; reps: string; kg: string };
const blank = (name = ''): Row => ({ name, sets: '3', reps: '10', kg: '' });
/** A logged exercise as the form shows it, weight in the user's unit. */
const rowOf = (e: { name: string; sets: number; reps: number; weightKg: number }, unit: Unit): Row => ({ name: e.name, sets: String(e.sets), reps: String(e.reps), kg: e.weightKg ? shownWeight(e.weightKg, unit) : '' });
const sameRow = (a: Row, b: Row) => a.name.trim() === b.name.trim() && num(a.sets) === num(b.sets) && num(a.reps) === num(b.reps) && a.kg.trim() === b.kg.trim();

export default function LogWorkout() {
  const c = useTheme();
  const unit = useTrain((s) => s.unit);
  const { training } = useToday();
  const autoComplete = useGame((s) => s.autoComplete);
  const add = useLogs((s) => s.add);
  const updateLog = useLogs((s) => s.update);
  const remove = useLogs((s) => s.remove);
  // With an id this screen edits that workout; without one it logs a new one.
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  useBackToQuests(from);
  const existing = useLogs((s) => (id ? s.workouts[id] : undefined));
  const editing = !!existing && !existing.deleted;
  // A new log is named after today's workout (Train), else "Workout".
  const [title, setTitle] = useState(existing?.title ?? (training && !training.rest ? training.name : 'Workout'));
  const [rows, setRows] = useState<Row[]>(existing?.exercises.length ? existing.exercises.map((e) => rowOf(e, unit)) : [blank()]);

  const saved = useItems((s) => s.exercises);
  const saveExercise = useItems((s) => s.saveExercise);
  const workouts = useLogs((s) => s.workouts);
  const [now] = useState(() => Date.now());
  // Typing an exercise name searches My exercises; the row shows the best matches.
  const [activeRow, setActiveRow] = useState<number | null>(null);
  const query = activeRow != null ? (rows[activeRow]?.name ?? '') : '';
  const options = useMemo(() => {
    const mine = orderItems(Object.values(saved), now);
    const common = COMMON.filter((n) => !saved[itemKey(n)]).map((name) => ({ key: itemKey(name), name, sets: 3, reps: 10, weightKg: 0, uses: 0, lastUsed: 0 }));
    const all = [...mine, ...common];
    const q = all.some((o) => o.name === query.trim()) ? '' : query;
    return (q.trim() ? searchItems(all, q, (o) => o.name, now) : all).slice(0, 24);
  }, [saved, query, now]);
  // The last session with this name ("Push"), to repeat it in one tap.
  const last = useMemo(() => (editing ? undefined : visible(workouts).find((w) => itemKey(w.title) === itemKey(title) && w.exercises.length)), [workouts, title, editing]);
  const fromSaved = (name: string): Row => {
    const s = saved[itemKey(name)];
    return s ? rowOf(s, unit) : blank(name);
  };

  const update = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const valid = rows.filter((r) => r.name.trim() && num(r.sets) > 0);

  if (id && !editing) {
    return (
      <FormScreen title="Workout Not Found" body="It was deleted, maybe on another phone." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={editing ? 'Edit Workout' : 'What did you train?'}
      cta={`${editing ? 'Save changes' : 'Save workout'}${valid.length ? ` · ${valid.length} exercise${valid.length > 1 ? 's' : ''}` : ''}`}
      canSubmit={title.trim().length > 0 && valid.length > 0}
      missing={!title.trim() ? 'Name the workout, e.g. Push or Legs' : 'Add at least one exercise with its sets'}
      onSubmit={() => {
        // An exercise left as it was keeps its set-by-set log from a live workout (compared as shown, so
        // a kg value seen in lb is not changed by rounding). Weights typed in lb are saved in kg.
        const exercises: Exercise[] = valid.map((r) => {
          const before = existing?.exercises.find((x) => sameRow(rowOf(x, unit), r));
          return before ?? { name: r.name.trim(), sets: num(r.sets), reps: num(r.reps), weightKg: toKg(num(r.kg), unit) };
        });
        if (editing) {
          updateLog('workouts', existing.id, { title: title.trim(), exercises });
          toastSaved('Workout updated', null);
        } else {
          add('workouts', { title: title.trim(), exercises });
          // Each exercise joins My exercises with its latest sets, reps and weight.
          exercises.forEach(saveExercise);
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
      {editing ? <Stack.Screen options={{ title: 'Edit Workout' }} /> : null}
      <TextField label="Session name" value={title} onChangeText={setTitle} />
      {last ? (
        <Button
          label={`Repeat last ${last.title} · ${last.exercises.length} exercise${last.exercises.length > 1 ? 's' : ''}`}
          variant="tonal"
          size="sm"
          icon="refresh"
          onPress={() => setRows(last.exercises.map((e) => rowOf(e, unit)))}
        />
      ) : null}
      <QuickPicks
        title={Object.keys(saved).length ? 'My exercises' : 'Suggestions'}
        manage="exercises"
        picks={options.map((o) => ({ key: o.key, label: o.name }))}
        selected={rows.map((r) => itemKey(r.name))}
        onPick={(key) => {
          const name = options.find((o) => o.key === key)?.name;
          if (!name) return;
          setRows((r) => {
            const i = r.findIndex((x) => itemKey(x.name) === key);
            if (i >= 0) return r.filter((_, j) => j !== i).concat(r.length === 1 ? [blank()] : []);
            // Fill the row being typed in (or the first empty one) with the last sets, reps and weight.
            const target = activeRow != null && r[activeRow] && !saved[itemKey(r[activeRow]!.name)] ? activeRow : r.findIndex((x) => !x.name.trim());
            return target >= 0 ? r.map((x, j) => (j === target ? fromSaved(name) : x)) : [...r, fromSaved(name)];
          });
          setActiveRow(null);
        }}
      />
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
            <TextField label="Exercise" value={r.name} onChangeText={(v) => update(i, { name: v })} onFocus={() => setActiveRow(i)} placeholder="Search or type" autoCapitalize="words" />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <TextField label="Sets" value={r.sets} onChangeText={(v) => update(i, { sets: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={2} />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Reps" value={r.reps} onChangeText={(v) => update(i, { reps: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={3} />
              </View>
              <View style={{ flex: 1.2 }}>
                <TextField label="Weight" value={r.kg} onChangeText={(v) => update(i, { kg: decimalInput(v, { comma: 'decimal' }) })} keyboardType="decimal-pad" maxLength={6} suffix={unit} />
              </View>
            </View>
          </View>
        </Surface>
      ))}
      <Button label="Add exercise" variant="tonal" icon="add" onPress={() => setRows((r) => [...r, blank()])} />
    </FormScreen>
  );
}
