import * as Haptics from 'expo-haptics';
import { Stack, router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { ExerciseDemo, NumberBadge } from '@/components/train-bits';
import { confirm } from '@/lib/confirm';
import { decimalInput } from '@/lib/numbers';
import { isTrainingQuest } from '@/lib/quests';
import { bestBefore, clock, isRecord, lastTime, recordGain, recordsIn, setLabel, shownWeight, toKg, type LoggedSet, type LoggedWorkout, type Unit } from '@/lib/train/sets';
import { newItem, restLabel } from '@/lib/train/items';
import { demoFor } from '@/lib/train/media';
import { allWorkouts, resolveExercise } from '@/lib/train/start';
import { useGame } from '@/store/game';
import { useItems } from '@/store/items';
import { changedFrom, finishedExercises, useLiveWorkout, type LiveExercise } from '@/store/live-workout';
import { useLogs } from '@/store/logs';
import { toastSaved, toastUndo } from '@/store/toast';
import { useTrain } from '@/store/train';
import { alpha, fonts, layout, radius, space, useTheme } from '@/theme';

/** The live workout: tick sets as you go, with last time's numbers, a rest timer and new records. */
export default function WorkoutScreen() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const live = useLiveWorkout((s) => s.live);
  const restEnd = useLiveWorkout((s) => s.restEnd);
  const restTotal = useLiveWorkout((s) => s.restTotal);
  const act = useLiveWorkout.getState();
  const unit = useTrain((s) => s.unit);
  const setUnit = useTrain((s) => s.setUnit);
  const [now, setNow] = useState(() => Date.now());
  // The open exercise shows its demo when it has one; tapping the button flips that.
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const buzzed = useRef<number | null>(null);
  // History is read once when the screen opens; it does not change while training.
  const history = useMemo<LoggedWorkout[]>(() => allWorkouts(), []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  // A short buzz when rest is over.
  useEffect(() => {
    if (restEnd && now >= restEnd && buzzed.current !== restEnd) {
      buzzed.current = restEnd;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      act.skipRest();
    }
  }, [now, restEnd, act]);

  if (!live) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: layout.gutter, gap: space.lg, backgroundColor: c.background }}>
        <Stack.Screen options={{ headerShown: false }} />
        <AppText variant="title">No workout running</AppText>
        <Button label="Back to Train" onPress={() => router.back()} />
      </View>
    );
  }

  const allSets = live.exercises.flatMap((e) => e.sets.filter((s) => !s.warm));
  const doneSets = allSets.filter((s) => s.done).length;
  const resting = !!restEnd && restEnd > now;

  const finish = () => {
    const exercises = finishedExercises(live);
    if (!exercises.length) {
      confirm('Nothing ticked yet', 'Tick the sets you did, or discard this workout.', 'Discard', () => {
        act.discard();
        router.back();
      });
      return;
    }
    const w = useLogs.getState().add('workouts', {
      title: live.title,
      exercises,
      durationMin: Math.max(1, Math.round((Date.now() - live.startedAt) / 60000)),
      ...(live.templateId ? { templateId: live.templateId } : null),
      ...(live.routineId ? { routineId: live.routineId } : null),
    });
    // Each exercise joins Quick Picks with its heaviest set, so the old quick logger keeps working.
    exercises.forEach((e) => useItems.getState().saveExercise(e));
    if (live.routineId) useTrain.getState().markRoutineDone(live.routineId);
    const records = Object.keys(recordsIn(w as LoggedWorkout, history)).length;
    const cleared = useGame.getState().autoComplete(isTrainingQuest);
    // Added or removed exercises today: offer once to keep that in the saved workout.
    const routine = live.routineId ? useTrain.getState().routines.find((r) => r.id === live.routineId) : undefined;
    const keep = routine && changedFrom(live, routine.items) && live.exercises.length > 0 ? live.exercises : null;
    act.discard();
    router.back();
    toastSaved(records ? `Workout saved · ${records} new record${records === 1 ? '' : 's'}` : 'Workout saved', cleared);
    if (routine && keep) {
      confirm(`Update ${routine.name}?`, `You changed its exercises today. Keep this list for next time?`, 'Keep changes', () => {
        const byId = new Map(routine.items.map((it) => [it.exerciseId, it]));
        const items = keep.flatMap((e) => (e.exerciseId ? [byId.get(e.exerciseId) ?? { ...newItem(e.exerciseId, e.track === 'time'), sets: Math.max(1, e.sets.filter((x) => !x.warm).length) }] : []));
        useTrain.getState().patchRoutine(routine.id, { items });
        toastSaved(`${routine.name} updated`, null);
      });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: layout.gutter, paddingBottom: space.md, gap: space.md, borderBottomWidth: 1, borderBottomColor: c.hairline }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Minimise workout" hitSlop={8} onPress={() => router.back()} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainer }}>
            <Icon name="expand" size={18} color={c.onSurface} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <AppText variant="section" numberOfLines={1}>
              {live.title}
            </AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {clock((now - live.startedAt) / 1000)} · {doneSets} of {allSets.length} sets
            </AppText>
          </View>
          <Button label="Finish" size="sm" onPress={finish} />
        </View>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: c.surfaceContainerHigh, overflow: 'hidden' }}>
          <View style={{ height: 4, width: `${allSets.length ? Math.round((doneSets / allSets.length) * 100) : 0}%`, backgroundColor: c.accent }} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: layout.gutter, paddingBottom: insets.bottom + (resting ? 150 : 60), gap: space.md }} keyboardShouldPersistTaps="handled">
        {live.exercises.length === 0 ? (
          <Surface>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Add your first exercise. Kairo fills in what you did last time.
            </AppText>
          </Surface>
        ) : null}
        {live.exercises.map((e, i) =>
          i === live.active ? (
            <ActiveExercise
              key={e.key}
              e={e}
              index={i}
              count={live.exercises.length}
              unit={unit}
              history={history}
              showDemo={!!demoFor(e.exerciseId) !== !!hidden[e.key]}
              onDemo={() => setHidden((h) => ({ ...h, [e.key]: !h[e.key] }))}
              onUnit={() => setUnit(unit === 'kg' ? 'lb' : 'kg')}
            />
          ) : (
            <CollapsedExercise key={e.key} e={e} index={i} unit={unit} history={history} onPress={() => act.setActive(i)} />
          ),
        )}
        <Button label="Add exercise" variant="tonal" icon="add" onPress={() => router.push({ pathname: '/exercise-pick', params: { to: 'live' } })} />
        <Button
          label="Discard workout"
          variant="text"
          onPress={() =>
            confirm('Discard this workout?', 'Nothing from this session is saved.', 'Discard', () => {
              act.discard();
              router.back();
            })
          }
        />
      </ScrollView>

      {resting ? (
        <View
          accessibilityLiveRegion="polite"
          style={{ position: 'absolute', left: layout.gutter, right: layout.gutter, bottom: insets.bottom + space.md, borderRadius: radius.xl, padding: space.lg, gap: space.sm, backgroundColor: c.primary }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ flex: 1 }}>
              <AppText variant="labelSmall" style={{ color: alpha(c.onPrimary, 0.7) }}>
                Rest
              </AppText>
              <AppText variant="displaySmall" style={{ color: c.onPrimary }}>
                {clock((restEnd! - now) / 1000)}
              </AppText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Add 15 seconds" onPress={() => act.addRest(15)} style={{ height: 40, paddingHorizontal: space.lg, borderRadius: 20, justifyContent: 'center', backgroundColor: alpha(c.onPrimary, 0.14) }}>
              <AppText variant="label" style={{ color: c.onPrimary }}>
                +15
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={act.skipRest} style={{ height: 40, paddingHorizontal: space.lg, borderRadius: 20, justifyContent: 'center', backgroundColor: c.accent }}>
              <AppText variant="label" style={{ color: c.onAccent }}>
                Skip
              </AppText>
            </Pressable>
          </View>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: alpha(c.onPrimary, 0.16), overflow: 'hidden' }}>
            <View style={{ height: 4, width: `${Math.max(0, Math.min(100, ((restEnd! - now) / 1000 / Math.max(1, restTotal)) * 100))}%`, backgroundColor: c.accent }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function CollapsedExercise({ e, index, unit, history, onPress }: { e: LiveExercise; index: number; unit: Unit; history: LoggedWorkout[]; onPress: () => void }) {
  const c = useTheme();
  const last = lastTime(history, e.name, e.exerciseId);
  const best = last ? [...last].filter((s) => !s.warm).sort((a, b) => b.kg - a.kg || b.reps - a.reps)[0] : undefined;
  const done = e.sets.filter((s) => s.done && !s.warm).length;
  const all = e.sets.filter((s) => !s.warm).length;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}, ${done} of ${all} sets done. Open`} onPress={onPress} android_ripple={{ color: c.ripple }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl, backgroundColor: c.surfaceContainer, borderWidth: 1, borderColor: c.hairline }}>
      <NumberBadge n={done === all && all ? '✓' : index + 1} on={done === all && all > 0} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <AppText variant="titleSmall">{e.name}</AppText>
        <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
          {e.target ?? `${all} sets`}
          {best ? ` · last ${setLabel(best, unit, e.track)}${e.track === 'weight' && best.kg ? ` ${unit}` : ''}` : ''}
        </AppText>
      </View>
      <Icon name="chevron" size={18} color={c.outline} />
    </Pressable>
  );
}

function ActiveExercise({ e, index, count, unit, history, showDemo, onDemo, onUnit }: { e: LiveExercise; index: number; count: number; unit: Unit; history: LoggedWorkout[]; showDemo: boolean; onDemo: () => void; onUnit: () => void }) {
  const c = useTheme();
  const act = useLiveWorkout.getState();
  const last = useMemo(() => lastTime(history, e.name, e.exerciseId) ?? [], [history, e.name, e.exerciseId]);
  const lastWork = last.filter((s) => !s.warm);
  const before = useMemo(() => bestBefore(history, e.name, e.exerciseId), [history, e.name, e.exerciseId]);
  const weighted = e.track === 'weight';
  let n = 0;
  return (
    <Surface padded={false}>
      <View style={{ padding: space.lg, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="section">{e.name}</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {index + 1} of {count}
              {e.target ? ` · Goal ${e.target}` : ''}
              {e.rest ? ` · rest ${restLabel(e.rest)}` : ''}
            </AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={showDemo ? 'Hide demo' : 'Show demo'} accessibilityState={{ expanded: showDemo }} hitSlop={6} onPress={onDemo} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: showDemo ? c.accentSoft : c.surfaceContainerHigh }}>
            <Icon name="start" size={18} color={showDemo ? c.accentText : c.onSurface} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${e.name}`}
            hitSlop={6}
            onPress={() => confirm(`Remove ${e.name}?`, 'Its sets in this workout are dropped.', 'Remove', () => act.removeExercise(e.key))}
            style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainerHigh }}>
            <Icon name="more" size={18} color={c.onSurface} />
          </Pressable>
        </View>
        {showDemo ? <ExerciseDemo def={resolveExercise(e.exerciseId, e.name)} size={220} /> : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Head w={32}>Set</Head>
          <Head flex>Last</Head>
          {weighted ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Switch to ${unit === 'kg' ? 'pounds' : 'kilograms'}`} onPress={onUnit} hitSlop={6} style={{ width: 72, alignItems: 'center' }}>
              <AppText variant="labelSmall" style={{ color: c.accentText }}>
                {unit} ⇄
              </AppText>
            </Pressable>
          ) : null}
          <Head w={64}>{e.track === 'time' ? 'Sec' : 'Reps'}</Head>
          <View style={{ width: 40 }} />
          {e.sets.length > 1 ? <View style={{ width: 28 }} /> : null}
        </View>
        {e.sets.map((s, i) => {
          const label = s.warm ? 'W' : String(++n);
          const prev = s.warm ? undefined : lastWork[n - 1];
          const set: LoggedSet = { kg: s.kg, reps: s.reps, warm: s.warm };
          const record = s.done && isRecord(set, before);
          return (
            <View key={i} style={{ gap: space.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xxs, borderRadius: radius.sm, backgroundColor: s.done ? c.accentSoft : 'transparent' }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={s.warm ? `Warm-up set, not counted. Tap to make it a work set` : `Set ${label}. Long press to make it a warm-up`}
                  onPress={() => (s.warm ? act.updateSet(e.key, i, { warm: false }) : undefined)}
                  onLongPress={() => (s.warm ? undefined : confirm(`Set ${label} a warm-up?`, 'Warm-up sets are not counted in totals or records.', 'Make warm-up', () => act.updateSet(e.key, i, { warm: true })))}
                  style={{ width: 32, alignItems: 'center' }}>
                  <AppText variant="label" style={{ color: s.warm ? c.accentText : c.onSurface }}>
                    {label}
                  </AppText>
                </Pressable>
                <AppText variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1 }} numberOfLines={1}>
                  {setLabel(prev, unit, e.track)}
                </AppText>
                {weighted ? <NumCell width={72} value={s.kg ? shownWeight(s.kg, unit) : ''} placeholder={unit} decimal done={s.done} label={`Set ${label} weight in ${unit}`} onCommit={(v) => act.updateSet(e.key, i, { kg: toKg(v, unit) })} /> : null}
                <NumCell width={64} value={s.reps ? String(s.reps) : ''} placeholder="0" done={s.done} label={`Set ${label} ${e.track === 'time' ? 'seconds' : 'reps'}`} onCommit={(v) => act.updateSet(e.key, i, { reps: Math.round(v) })} />
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: s.done }}
                  accessibilityLabel={`${s.done ? 'Undo' : 'Complete'} set ${label}`}
                  hitSlop={4}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    act.toggleSet(e.key, i);
                  }}
                  style={{ width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? c.accent : c.surfaceContainerHigh, borderWidth: s.done ? 0 : 1.5, borderColor: c.outlineVariant }}>
                  {s.done ? <Icon name="check" size={18} color={c.onAccent} /> : null}
                </Pressable>
                {e.sets.length > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={s.warm ? 'Remove warm-up set' : `Remove set ${label}`}
                    hitSlop={{ top: 8, bottom: 8, left: 2, right: 8 }}
                    onPress={() => {
                      const removed = e.sets[i]!;
                      act.removeSet(e.key, i);
                      toastUndo(s.warm ? 'Warm-up set removed' : `Set ${label} removed`, () => act.insertSet(e.key, i, removed));
                    }}
                    style={{ width: 28, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="close" size={16} color={c.onSurfaceVariant} />
                  </Pressable>
                ) : null}
              </View>
              {record ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', marginLeft: 40, paddingHorizontal: space.sm, height: 26, borderRadius: radius.full, backgroundColor: c.accentSoft }}>
                  <Icon name="trophy" size={14} color={c.accentText} />
                  <AppText variant="labelSmall" style={{ color: c.accentText, letterSpacing: 0.4, textTransform: 'none' }}>
                    New record: {setLabel(set, unit, e.track)}
                    {weighted && set.kg ? ` ${unit}` : ''} ({recordGain(set, before, unit)})
                  </AppText>
                </View>
              ) : null}
            </View>
          );
        })}
        <Button label="Add set" variant="text" icon="add" onPress={() => act.addSet(e.key)} />
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
          Only ticked sets are saved. Hold a set number to make it a warm-up.
        </AppText>
      </View>
    </Surface>
  );
}

function Head({ children, w, flex }: { children: string; w?: number; flex?: boolean }) {
  return (
    <AppText variant="labelSmall" color="onSurfaceVariant" style={[{ textAlign: 'center' }, flex ? { flex: 1, textAlign: 'left' } : { width: w }]}>
      {children}
    </AppText>
  );
}

/** A number cell that keeps what is typed ("82." on the way to "82.5") and saves the number. */
function NumCell({ value, placeholder, width, decimal, done, label, onCommit }: { value: string; placeholder: string; width: number; decimal?: boolean; done: boolean; label: string; onCommit: (v: number) => void }) {
  const c = useTheme();
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(value);
  // Shown value changes from outside (kg/lb switch, a new set): follow it unless typing.
  if (value !== shown && !focused) {
    setShown(value);
    setText(value);
  }
  return (
    <TextInput
      accessibilityLabel={label}
      value={text}
      placeholder={placeholder}
      placeholderTextColor={c.outline}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      maxLength={6}
      selectTextOnFocus
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onChangeText={(v) => {
        const t = decimal ? decimalInput(v, { comma: 'decimal' }) : v.replace(/\D/g, '');
        setText(t);
        onCommit(Number(t) || 0);
      }}
      style={{
        width,
        height: 40,
        borderRadius: radius.sm,
        textAlign: 'center',
        fontFamily: fonts.display,
        fontSize: 16,
        color: c.onSurface,
        backgroundColor: done ? 'transparent' : c.surfaceContainerHigh,
      }}
    />
  );
}
