import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { TextField } from '@/components/text-field';
import { ExerciseDemo } from '@/components/train-bits';
import { EQUIPMENT, MUSCLES, TRACKS, cleanExerciseName, exerciseKey, findExercise, searchExercises, type Equipment, type ExerciseDef, type Muscle, type Track } from '@/lib/train/catalog';
import { addPicked, newItem } from '@/lib/train/items';
import { demoFor } from '@/lib/train/media';
import { addToLive } from '@/lib/train/start';
import { toastSaved } from '@/store/toast';
import { useTrain } from '@/store/train';
import { layout, radius, space, useTheme } from '@/theme';

type To = 'live' | 'routine' | 'library';

/**
 * Add exercise: search the library and your own first; if it is not there, create it. For a workout
 * (to=routine, id) tap several and add them at once; during a live workout one tap adds it.
 */
export default function ExercisePick() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { to = 'library', id } = useLocalSearchParams<{ to?: To; id?: string }>();
  const custom = useTrain((s) => s.custom);
  const addCustom = useTrain((s) => s.addCustom);
  const routine = useTrain((s) => (id ? s.routines.find((r) => r.id === id) : undefined));
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [mus, setMus] = useState<Muscle>('Legs');
  const [eq, setEq] = useState<Equipment>('Dumbbell');
  const [track, setTrack] = useState<Track>('weight');
  const [note, setNote] = useState('');

  const matches = useMemo(() => searchExercises(query, { muscle, custom }).slice(0, 40), [query, muscle, custom]);
  const exact = matches.some((m) => exerciseKey(m.name) === exerciseKey(query));

  const use = (def: ExerciseDef) => {
    if (to === 'live') {
      addToLive(def);
      toastSaved(`${def.name} added`, null);
      router.back();
    } else if (to === 'routine') {
      setPicked((p) => (p.includes(def.id) ? p.filter((x) => x !== def.id) : [...p, def.id]));
    } else setOpen(open === def.id ? null : def.id);
  };
  /** Adds the picked exercises to the workout (skipping ones it has) and goes back. */
  const addToRoutine = (ids: string[]) => {
    const r = id ? useTrain.getState().routines.find((x) => x.id === id) : undefined;
    if (!r) return router.back();
    const mine = useTrain.getState().custom;
    const items = addPicked(r.items, ids, (eid) => newItem(eid, findExercise(eid, mine)?.track === 'time'));
    const added = items.length - r.items.length;
    useTrain.getState().patchRoutine(r.id, { items });
    toastSaved(added ? `${added} exercise${added === 1 ? '' : 's'} added to ${r.name}` : 'Already in this workout', null);
    router.back();
  };
  const inRoutine = new Set(routine?.items.map((i) => i.exerciseId) ?? []);

  if (creating) {
    const clean = cleanExerciseName(name);
    return (
      <FormScreen
        title="New exercise"
        body="Saved to your exercises and synced to your other phones."
        cta={to === 'library' ? 'Save exercise' : 'Save and add to workout'}
        canSubmit={clean.length >= 2}
        missing="Name the exercise"
        onSubmit={() => {
          const def = addCustom({ name: clean, muscle: mus, equipment: eq, track, note });
          if (to === 'library') {
            toastSaved(`${def.name} saved`, null);
            setCreating(false);
            setQuery(def.name);
          } else if (to === 'routine') addToRoutine([...picked, def.id]);
          else use(def);
        }}>
        <Stack.Screen options={{ title: '' }} />
        <TextField label="Name" value={name} onChangeText={setName} autoCapitalize="sentences" maxLength={40} />
        <ChipRow label="Main muscle" values={MUSCLES} value={mus} onChange={setMus} />
        <ChipRow label="Equipment" values={EQUIPMENT} value={eq} onChange={setEq} />
        <ChipRow label="What to track" values={TRACKS.map((t) => t.value)} labels={TRACKS.map((t) => t.label)} value={track} onChange={setTrack} />
        <TextField label="Form note (optional)" value={note} onChangeText={setNote} placeholder="e.g. Seat on notch 4" maxLength={200} multiline />
        <Pressable accessibilityRole="button" onPress={() => setCreating(false)} hitSlop={8}>
          <AppText variant="label" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
            Back to search
          </AppText>
        </Pressable>
      </FormScreen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: layout.gutter, paddingBottom: space.xxxl, gap: space.lg }} keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic">
        <Stack.Screen options={{ title: to === 'library' ? 'Exercises' : to === 'routine' && routine ? `Add to ${routine.name}` : 'Add Exercise' }} />
        <TextField label="Search exercises" value={query} onChangeText={setQuery} placeholder="Name, muscle or equipment" autoCapitalize="none" autoFocus={to !== 'library'} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -layout.gutter }} keyboardShouldPersistTaps="handled">
          <View style={{ width: layout.gutter - space.sm }} />
          <Chip label="All" selected={!muscle} onPress={() => setMuscle(null)} />
          {MUSCLES.map((m) => (
            <Chip key={m} label={m} selected={muscle === m} onPress={() => setMuscle(muscle === m ? null : m)} />
          ))}
          <View style={{ width: layout.gutter - space.sm }} />
        </ScrollView>

        {query.trim().length >= 2 && !exact ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setName(cleanExerciseName(query));
              if (muscle) setMus(muscle);
              setCreating(true);
            }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.outline, opacity: pressed ? 0.8 : 1 })}>
            <Icon name="add" size={20} color={c.onSurface} />
            <View style={{ flex: 1, gap: space.xxs }}>
              <AppText variant="titleSmall">Create “{cleanExerciseName(query)}”</AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                Not in the list? Add it as your own
              </AppText>
            </View>
          </Pressable>
        ) : null}

        <AppText variant="labelSmall" color="onSurfaceVariant">
          {query.trim() ? (matches.length ? 'CLOSE MATCHES' : 'NO MATCHES') : 'ALL EXERCISES'}
        </AppText>
        {matches.length ? (
          <Surface padded={false}>
            {matches.map((m, i) => {
              const demo = demoFor(m.id);
              const have = to === 'routine' && inRoutine.has(m.id);
              const on = picked.includes(m.id);
              return (
                <View key={m.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                  <Pressable
                    accessibilityRole={to === 'routine' ? 'checkbox' : 'button'}
                    accessibilityState={to === 'routine' ? { checked: on || have, disabled: have } : undefined}
                    accessibilityLabel={to === 'library' ? `${m.name}, show how` : to === 'routine' ? `${m.name}${have ? ', already in this workout' : ''}` : `Add ${m.name}`}
                    disabled={have}
                    onPress={() => use(m)}
                    android_ripple={{ color: c.ripple }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, minHeight: 64, backgroundColor: on ? c.accentSoft : 'transparent', opacity: have ? 0.5 : 1 }}>
                    {demo ? (
                      <Image source={demo.source} autoplay={false} contentFit="cover" style={{ width: 72, height: 40, borderRadius: 10, backgroundColor: c.surfaceContainerHigh }} accessibilityIgnoresInvertColors />
                    ) : (
                      <View style={{ width: 72, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainerHigh }}>
                        <Icon name="train" size={16} color={c.onSurfaceVariant} />
                      </View>
                    )}
                    <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
                      <AppText variant="titleSmall">{m.name}</AppText>
                      <AppText variant="bodySmall" color="onSurfaceVariant">
                        {have ? 'In this workout' : `${m.muscle} · ${m.equipment}${m.custom ? ' · yours' : ''}`}
                      </AppText>
                    </View>
                    {to === 'routine' ? (
                      <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: on || have ? c.accent : 'transparent', borderWidth: on || have ? 0 : 2, borderColor: c.outline }}>
                        {on || have ? <Icon name="check" size={14} color={c.onAccent} /> : null}
                      </View>
                    ) : (
                      <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainerHighest }}>
                        <Icon name={to === 'library' ? (open === m.id ? 'collapse' : 'expand') : 'add'} size={16} color={c.onSurface} />
                      </View>
                    )}
                  </Pressable>
                  {open === m.id ? (
                    <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
                      <ExerciseDemo def={m} />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Surface>
        ) : null}
      </ScrollView>
      {to === 'routine' ? (
        <View style={{ paddingHorizontal: layout.gutter, paddingTop: space.md, paddingBottom: insets.bottom + space.md, backgroundColor: c.background, borderTopWidth: 1, borderTopColor: c.hairline }}>
          <Button label={picked.length ? `Add ${picked.length} exercise${picked.length === 1 ? '' : 's'}` : 'Tick the exercises to add'} fullWidth disabled={!picked.length} onPress={() => addToRoutine(picked)} />
        </View>
      ) : null}
    </View>
  );
}

function ChipRow<T extends string>({ label, values, labels, value, onChange }: { label: string; values: readonly T[]; labels?: string[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="labelSmall" color="onSurfaceVariant">
        {label}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {values.map((v, i) => (
          <Chip key={v} label={labels?.[i] ?? v} selected={value === v} onPress={() => onChange(v)} />
        ))}
      </View>
    </View>
  );
}
