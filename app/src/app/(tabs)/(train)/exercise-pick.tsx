import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chip } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { TextField } from '@/components/text-field';
import { ExerciseDemo } from '@/components/train-bits';
import { EQUIPMENT, MUSCLES, TRACKS, cleanExerciseName, exerciseKey, searchExercises, type Equipment, type ExerciseDef, type Muscle, type Track } from '@/lib/train/catalog';
import { addToLive } from '@/lib/train/start';
import { useRoutineDraft } from '@/store/routine-draft';
import { toastSaved } from '@/store/toast';
import { useTrain } from '@/store/train';
import { layout, radius, space, useTheme } from '@/theme';

type To = 'live' | 'routine' | 'library';

/** Add exercise: search the library and your own first; if it is not there, create it. */
export default function ExercisePick() {
  const c = useTheme();
  const { to = 'library' } = useLocalSearchParams<{ to?: To }>();
  const custom = useTrain((s) => s.custom);
  const addCustom = useTrain((s) => s.addCustom);
  const addToDraft = useRoutineDraft((s) => s.add);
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
      addToDraft(def.id, def.track === 'time');
      router.back();
    } else setOpen(open === def.id ? null : def.id);
  };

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
          } else use(def);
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
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: layout.gutter, paddingBottom: space.xxxl, gap: space.lg }} keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen options={{ title: to === 'library' ? 'Exercises' : 'Add Exercise' }} />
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
          {matches.map((m, i) => (
            <View key={m.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={to === 'library' ? `${m.name}, show how` : `Add ${m.name}`}
                onPress={() => use(m)}
                android_ripple={{ color: c.ripple }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: space.md, minHeight: 60 }}>
                <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
                  <AppText variant="titleSmall">{m.name}</AppText>
                  <AppText variant="bodySmall" color="onSurfaceVariant">
                    {m.muscle} · {m.equipment}
                    {m.custom ? ' · yours' : ''}
                  </AppText>
                </View>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainerHighest }}>
                  <Icon name={to === 'library' ? (open === m.id ? 'collapse' : 'expand') : 'add'} size={16} color={c.onSurface} />
                </View>
              </Pressable>
              {open === m.id ? (
                <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
                  <ExerciseDemo def={m} />
                </View>
              ) : null}
            </View>
          ))}
        </Surface>
      ) : null}
    </ScrollView>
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
