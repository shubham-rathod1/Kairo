import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { TextField } from '@/components/text-field';
import { NumberBadge } from '@/components/train-bits';
import { confirm } from '@/lib/confirm';
import { findExercise } from '@/lib/train/catalog';
import { startRoutine } from '@/lib/train/start';
import { listTemplates } from '@/lib/train/templates';
import { useRoutineDraft } from '@/store/routine-draft';
import { toastSaved } from '@/store/toast';
import { useTrain } from '@/store/train';
import { radius, space, useTheme } from '@/theme';

/** Build a workout, or edit one from My workouts: a name and a list of exercises with sets and reps. */
export default function RoutineScreen() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useTrain((s) => (id ? s.routines.find((r) => r.id === id) : undefined));
  const custom = useTrain((s) => s.custom);
  const saveRoutine = useTrain((s) => s.saveRoutine);
  const removeRoutine = useTrain((s) => s.removeRoutine);
  const items = useRoutineDraft((s) => s.items);
  const setItems = useRoutineDraft((s) => s.set);
  const [name, setName] = useState(existing?.name ?? '');
  useEffect(() => {
    setItems(existing?.items ?? []);
    // Only when the screen opens: later edits live in the draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const patch = (i: number, p: Partial<(typeof items)[number]>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const save = () => saveRoutine({ id: existing?.id, name: name.trim() || 'My workout', items, templateId: existing?.templateId, lastDone: existing?.lastDone });

  return (
    <FormScreen
      title={existing ? 'Edit workout' : 'Build a workout'}
      body={existing ? undefined : 'Pick your exercises, or start from a template and change it.'}
      cta={existing ? 'Save changes' : 'Save workout'}
      canSubmit={items.length > 0}
      missing="Add at least one exercise"
      onSubmit={() => {
        save();
        toastSaved(existing ? 'Workout updated' : 'Saved to My workouts', null);
        router.back();
      }}
      footer={
        existing ? (
          <View style={{ gap: space.sm }}>
            <Button
              label="Start this workout"
              icon="start"
              variant="tonal"
              onPress={() => {
                const r = save();
                router.back();
                startRoutine(r);
              }}
            />
            <Button
              label="Delete this workout"
              variant="danger"
              icon="delete"
              onPress={() =>
                confirm('Delete this workout?', `${existing.name} leaves My workouts. Workouts you logged with it stay in History.`, 'Delete', () => {
                  router.back();
                  removeRoutine(existing.id);
                })
              }
            />
          </View>
        ) : undefined
      }>
      <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Upper A, Home dumbbells" maxLength={40} autoCapitalize="words" />
      {!existing && !items.length ? (
        <View style={{ gap: space.sm }}>
          <AppText variant="labelSmall" color="onSurfaceVariant">
            START FROM A TEMPLATE
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {listTemplates('all')
              .filter((t) => !t.days)
              .map((t) => (
                <Chip
                  key={t.id}
                  label={t.name}
                  selected={false}
                  onPress={() => {
                    setItems(t.items);
                    if (!name.trim()) setName(t.name);
                  }}
                />
              ))}
          </View>
        </View>
      ) : null}
      {items.length ? (
        <Surface padded={false}>
          {items.map((it, i) => {
            const def = findExercise(it.exerciseId, custom);
            return (
              <View key={`${it.exerciseId}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: space.xs, paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                <NumberBadge n={i + 1} />
                <View style={{ flex: 1, gap: space.xs }}>
                  <AppText variant="titleSmall" numberOfLines={1}>
                    {def?.name ?? 'Exercise'}
                  </AppText>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <MiniStep label="sets" value={it.sets} onChange={(n) => patch(i, { sets: Math.min(10, Math.max(1, n)) })} />
                    <AppText variant="bodySmall" color="onSurfaceVariant">
                      × {it.reps}
                      {def?.track === 'time' ? ' s' : ''}
                    </AppText>
                  </View>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${def?.name ?? 'exercise'}`} hitSlop={8} onPress={() => setItems(items.filter((_, j) => j !== i))} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="close" size={18} color={c.outline} />
                </Pressable>
              </View>
            );
          })}
        </Surface>
      ) : null}
      <Button label="Add exercise" variant="tonal" icon="add" onPress={() => router.push({ pathname: '/exercise-pick', params: { to: 'routine' } })} />
    </FormScreen>
  );
}

/** "− 3 sets +" in a small pill. */
function MiniStep({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const c = useTheme();
  const btn = (icon: 'minus' | 'add', by: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${by > 0 ? 'More' : 'Fewer'} ${label}`} hitSlop={6} onPress={() => onChange(value + by)} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={14} color={c.onSurface} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.full, backgroundColor: c.surfaceContainerHigh }}>
      {btn('minus', -1)}
      <AppText variant="label" style={{ minWidth: 48, textAlign: 'center' }}>
        {value} {label}
      </AppText>
      {btn('add', 1)}
    </View>
  );
}
