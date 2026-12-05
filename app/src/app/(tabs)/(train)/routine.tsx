import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { PhotoHero, Surface } from '@/components/section';
import { SortableList } from '@/components/sortable-list';
import { ExerciseDemo, isTimed, workoutPhoto } from '@/components/train-bits';
import { confirm } from '@/lib/confirm';
import { findExercise } from '@/lib/train/catalog';
import { bumpReps, bumpRest, bumpSets, restLabel } from '@/lib/train/items';
import { demoFor } from '@/lib/train/media';
import { currentLevel, startRoutine, startTemplate } from '@/lib/train/start';
import { findTemplate, minutesFor, type PlanItem } from '@/lib/train/templates';
import { WEEKDAYS, WEEKDAYS_LONG, daysLabel, hasDay } from '@/lib/train/week';
import { toastSaved, toastUndo } from '@/store/toast';
import { templateItems, useTrain, type Routine } from '@/store/train';
import { alpha, fonts, layout, radius, space, useTheme } from '@/theme';

/**
 * One workout: its name, the days it is done on, and its exercises (demo, sets, reps, rest). The same
 * screen for a Kairo template, a copy of one, and one the user builds. Changes save as you go; a
 * template becomes the user's own copy on the first change.
 */
export default function RoutineScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; template?: string }>();
  const tpl = findTemplate(params.template);
  const [level] = useState(currentLevel);
  const [rid, setRid] = useState<string | null>(params.id ?? null);
  const routine = useTrain((s) => (rid ? s.routines.find((r) => r.id === rid) : undefined));
  const custom = useTrain((s) => s.custom);
  const [name, setName] = useState(routine?.name ?? tpl?.name ?? '');
  const [open, setOpen] = useState<string | null>(null);
  // Set when this screen made a blank workout: one left with no exercises and no days is not kept.
  const createdHere = useRef<string | null>(null);
  useEffect(
    () => () => {
      const id = createdHere.current;
      const r = id ? useTrain.getState().routines.find((x) => x.id === id) : undefined;
      if (r && !r.items.length && !r.days) useTrain.getState().removeRoutine(r.id);
    },
    [],
  );

  const items: PlanItem[] = routine?.items ?? (tpl ? templateItems(tpl, level) : []);
  const templateOf = findTemplate(routine?.templateId ?? tpl?.id);
  const title = routine?.name ?? tpl?.name ?? 'New workout';

  /** The saved workout to change: this one, else a copy of the template, else a new one. */
  const ensure = (): Routine => {
    const s = useTrain.getState();
    const have = rid ? s.routines.find((r) => r.id === rid) : undefined;
    if (have) return have;
    let r: Routine;
    if (tpl) {
      const before = s.routines.some((x) => x.templateId === tpl.id);
      r = s.copyTemplate(tpl, level);
      if (!before) toastSaved(`${tpl.name} saved to My workouts`, null);
    } else {
      r = s.saveRoutine({ name: name.trim() || 'My workout', items: [] });
      createdHere.current = r.id;
    }
    setRid(r.id);
    return r;
  };
  const setItems = (next: PlanItem[]) => useTrain.getState().patchRoutine(ensure().id, { items: next });
  const patchItem = (i: number, f: (x: PlanItem) => PlanItem) => setItems(items.map((x, j) => (j === i ? f(x) : x)));

  const toggleDay = (d: number) => {
    const r = ensure();
    const moved = useTrain.getState().setDay(r.id, d, !hasDay(r.days, d));
    if (moved) toastSaved(`${WEEKDAYS_LONG[d]} moved from ${moved.name} to ${r.name}`, null);
  };
  const removeItem = (i: number) => {
    const before = items;
    const def = findExercise(before[i]?.exerciseId, custom);
    const r = ensure();
    useTrain.getState().patchRoutine(r.id, { items: before.filter((_, j) => j !== i) });
    toastUndo(`${def?.name ?? 'Exercise'} removed`, () => useTrain.getState().patchRoutine(r.id, { items: before }));
  };
  const addExercises = () => router.push({ pathname: '/exercise-pick', params: { to: 'routine', id: ensure().id } });
  const start = () => {
    if (!items.length) return;
    router.back();
    if (routine) startRoutine(routine);
    else if (tpl) startTemplate(tpl.id, level);
  };
  const saveName = () => {
    const clean = name.trim();
    if (!clean) return setName(title === 'New workout' ? '' : title);
    if (clean === title) return;
    useTrain.getState().patchRoutine(ensure().id, { name: clean });
  };

  const days = routine?.days;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120, gap: layout.section }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <PhotoHero
          source={workoutPhoto(routine ?? (tpl ? { templateId: tpl.id } : undefined))}
          height={240}
          style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}
          top={
            <View style={{ flex: 1, flexDirection: 'row', marginTop: insets.top }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={6} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.photoGlass }}>
                <Icon name="back" size={20} color={c.onPhoto} />
              </Pressable>
            </View>
          }>
          <View style={{ gap: space.xs }}>
            <AppText variant="labelSmall" style={{ color: alpha(c.onPhoto, 0.85) }}>
              {routine ? (routine.templateId ? 'YOUR COPY OF A KAIRO TEMPLATE' : 'YOUR WORKOUT') : tpl ? 'KAIRO TEMPLATE' : 'NEW WORKOUT'}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <TextInput
                accessibilityLabel="Workout name"
                value={name}
                onChangeText={setName}
                onEndEditing={saveName}
                placeholder="Name it, e.g. Upper A"
                placeholderTextColor={alpha(c.onPhoto, 0.6)}
                maxLength={40}
                returnKeyType="done"
                style={{ flex: 1, padding: 0, fontFamily: fonts.display, fontSize: 28, color: c.onPhoto }}
              />
              <Icon name="edit" size={18} color={alpha(c.onPhoto, 0.85)} />
            </View>
            <AppText variant="bodySmall" style={{ color: alpha(c.onPhoto, 0.88) }}>
              {items.length ? `${items.length} exercise${items.length === 1 ? '' : 's'} · about ${minutesFor(items, 'intermediate', isTimed)} min` : 'Add exercises below'}
              {templateOf?.focus ? ` · ${templateOf.focus}` : ''}
            </AppText>
          </View>
        </PhotoHero>

        <View style={{ paddingHorizontal: layout.gutter, gap: space.md }}>
          <AppText variant="section">Train on</AppText>
          <View style={{ flexDirection: 'row', gap: space.xs }}>
            {WEEKDAYS.map((d, i) => {
              const on = hasDay(days, i);
              return (
                <Pressable
                  key={d}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={WEEKDAYS_LONG[i]}
                  onPress={() => toggleDay(i)}
                  style={{ flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.primary : c.surfaceContainer, borderWidth: on ? 0 : 1, borderColor: c.hairline }}>
                  <AppText variant="label" style={{ color: on ? c.onPrimary : c.onSurface }}>
                    {d.slice(0, 2)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {days ? `Shows up as today's workout every ${daysLabel(days)}. One workout per day.` : 'No day yet. It stays in My workouts and you can start it any time.'}
          </AppText>
        </View>

        <View style={{ paddingHorizontal: layout.gutter, gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <AppText variant="section" style={{ flex: 1 }}>
              Exercises
            </AppText>
            {items.length > 1 ? (
              <AppText variant="bodySmall" color="onSurfaceVariant">
                Drag the handle to reorder
              </AppText>
            ) : null}
          </View>
          <Surface padded={false}>
            <SortableList
              items={items.map((it, i) => ({ it, i, key: `${it.exerciseId}-${i}` }))}
              keyOf={(x) => x.key}
              gap={0}
              enabled={items.length > 1}
              onReorder={(keys) => {
                const byKey = new Map(items.map((it, i) => [`${it.exerciseId}-${i}`, it]));
                setItems(keys.flatMap((k) => byKey.get(k) ?? []));
              }}
              renderItem={({ it, i, key }, handle) => {
                const def = findExercise(it.exerciseId, custom);
                const timed = def?.track === 'time';
                const on = open === key;
                const demo = demoFor(it.exerciseId);
                return (
                  <View style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline, backgroundColor: c.surfaceContainer }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.sm, paddingRight: space.xxs, minHeight: 64 }}>
                      {handle}
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${def?.name ?? 'Exercise'}, ${it.sets} sets of ${it.reps}. ${on ? 'Hide' : 'Show'} demo and targets`} onPress={() => setOpen(on ? null : key)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm }}>
                        {demo ? (
                          <Image source={demo.source} autoplay={false} contentFit="cover" style={{ width: 72, height: 40, borderRadius: 10, backgroundColor: c.surfaceContainerHigh }} accessibilityIgnoresInvertColors />
                        ) : (
                          <View style={{ width: 72, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainerHigh }}>
                            <Icon name="train" size={18} color={c.onSurfaceVariant} />
                          </View>
                        )}
                        <View style={{ flex: 1, gap: space.xxs }}>
                          <AppText variant="titleSmall" numberOfLines={1}>
                            {def?.name ?? 'Exercise'}
                          </AppText>
                          <AppText variant="bodySmall" color="onSurfaceVariant">
                            {it.sets} set{it.sets === 1 ? '' : 's'} · {it.reps}
                            {timed ? ' s' : ' reps'}
                          </AppText>
                        </View>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${def?.name ?? 'exercise'}`} onPress={() => removeItem(i)} hitSlop={4} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="close" size={18} color={c.onSurfaceVariant} />
                      </Pressable>
                    </View>
                    {on && def ? (
                      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md }}>
                        <ExerciseDemo def={def} />
                        <View style={{ flexDirection: 'row', gap: space.sm }}>
                          <Stepper label="Sets" value={String(it.sets)} onMinus={() => patchItem(i, (x) => ({ ...x, sets: bumpSets(x.sets, -1) }))} onPlus={() => patchItem(i, (x) => ({ ...x, sets: bumpSets(x.sets, 1) }))} />
                          <Stepper label={timed ? 'Seconds' : 'Reps'} value={it.reps} onMinus={() => patchItem(i, (x) => ({ ...x, reps: bumpReps(x.reps, -1, timed) }))} onPlus={() => patchItem(i, (x) => ({ ...x, reps: bumpReps(x.reps, 1, timed) }))} />
                          <Stepper label="Rest" value={restLabel(it.rest)} onMinus={() => patchItem(i, (x) => ({ ...x, rest: bumpRest(x.rest, -1) }))} onPlus={() => patchItem(i, (x) => ({ ...x, rest: bumpRest(x.rest, 1) }))} />
                        </View>
                      </View>
                    ) : null}
                  </View>
                );
              }}
            />
            <Pressable accessibilityRole="button" onPress={addExercises} style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, borderTopWidth: items.length ? 1 : 0, borderTopColor: c.hairline }}>
              <Icon name="add" size={18} color={c.accentText} />
              <AppText variant="label" style={{ color: c.accentText }}>
                Add exercises
              </AppText>
            </Pressable>
          </Surface>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Changes save as you go.
          </AppText>
          {routine?.templateId && templateOf ? (
            <Button
              label={`Reset to Kairo's ${templateOf.name}`}
              variant="text"
              icon="undo"
              onPress={() =>
                confirm(`Reset ${routine.name}?`, `Exercises go back to Kairo's ${templateOf.name}. Your days stay.`, 'Reset', () => {
                  useTrain.getState().patchRoutine(routine.id, { items: templateItems(templateOf, level) });
                  toastSaved('Back to Kairo’s version', null);
                })
              }
            />
          ) : null}
          {routine ? (
            <Button
              label="Delete this workout"
              variant="danger"
              icon="delete"
              onPress={() =>
                confirm('Delete this workout?', `${routine.name} leaves My workouts and its days are freed. Workouts you logged with it stay in History.`, 'Delete', () => {
                  createdHere.current = null;
                  router.back();
                  useTrain.getState().removeRoutine(routine.id);
                })
              }
            />
          ) : null}
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: layout.gutter, paddingTop: space.md, paddingBottom: insets.bottom + space.md, backgroundColor: c.background, borderTopWidth: 1, borderTopColor: c.hairline }}>
        <Button label={items.length ? `Start ${title}` : 'Add an exercise to start'} icon="start" fullWidth disabled={!items.length} onPress={start} />
      </View>
    </View>
  );
}

/** A labelled − value + box for sets, reps and rest. */
function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  const c = useTheme();
  const btn = (icon: 'minus' | 'add', onPress: () => void, what: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${what} ${label.toLowerCase()}`} onPress={onPress} hitSlop={4} style={{ width: 32, height: 36, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={14} color={c.onSurface} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1, borderRadius: radius.md, paddingTop: space.xs, backgroundColor: c.surfaceContainerHigh }}>
      <AppText variant="labelSmall" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
        {label}
      </AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {btn('minus', onMinus, 'Less')}
        <AppText variant="label" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
          {value}
        </AppText>
        {btn('add', onPlus, 'More')}
      </View>
    </View>
  );
}
