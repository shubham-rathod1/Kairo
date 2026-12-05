import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chip } from '@/components/chip';
import { ShowMore } from '@/components/fold';
import { Icon } from '@/components/icon';
import { EmptyRow } from '@/components/log-row';
import { Section, Surface } from '@/components/section';
import { Segmented } from '@/components/segmented';
import { dayLabel } from '@/lib/format';
import { PAGE } from '@/lib/list-view';
import { dayKey } from '@/lib/progress';
import { progressOf, recordsIn, setLabel, setScore, setsOf, shownWeight, topLifts, workSets, workoutSets, workoutVolume, type LoggedWorkout } from '@/lib/train/sets';
import { resolveExercise } from '@/lib/train/start';
import { useLogs, visible } from '@/store/logs';
import { useTrain } from '@/store/train';
import { layout, radius, space, useTheme } from '@/theme';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Workout history: a month calendar and every session, and progress per lift. */
export default function HistoryScreen() {
  const c = useTheme();
  const table = useLogs((s) => s.workouts);
  const unit = useTrain((s) => s.unit);
  const [tab, setTab] = useState<'sessions' | 'progress'>('sessions');
  const [shown, setShown] = useState(PAGE);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const workouts = useMemo(() => visible(table) as LoggedWorkout[], [table]);
  // Records per workout, against everything before it (workouts are newest first).
  const records = useMemo(() => Object.fromEntries(workouts.map((w, i) => [w.id, recordsIn(w, workouts.slice(i + 1))])), [workouts]);
  const lifts = useMemo(() => topLifts(workouts, 8), [workouts]);
  const [lift, setLift] = useState<string | null>(null);
  const picked = lifts.find((l) => l.name === lift) ?? lifts[0];

  const monthKey = dayKey(month).slice(0, 7);
  const inMonth = workouts.filter((w) => w.day.startsWith(monthKey));
  const trained = new Set(inMonth.map((w) => w.day));
  const monthRecords = inMonth.reduce((n, w) => n + Object.keys(records[w.id] ?? {}).length, 0);
  const lead = (month.getDay() + 6) % 7;
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array.from({ length: lead }, () => 0), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  const today = dayKey();
  const shift = (by: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + by, 1));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: layout.gutter, paddingBottom: space.xxxl, gap: layout.section }} contentInsetAdjustmentBehavior="automatic">
      <Segmented value={tab} onChange={setTab} options={[{ value: 'sessions', label: 'Sessions' }, { value: 'progress', label: 'Progress' }]} />

      {tab === 'sessions' ? (
        <>
          <Surface>
            <View style={{ gap: space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <View style={{ flex: 1 }}>
                  <AppText variant="section">{month.toLocaleDateString(undefined, { month: 'long', year: month.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })}</AppText>
                  <AppText variant="bodySmall" color="onSurfaceVariant">
                    {inMonth.length} workout{inMonth.length === 1 ? '' : 's'} · {monthRecords} record{monthRecords === 1 ? '' : 's'}
                  </AppText>
                </View>
                <MonthButton icon="back" label="Previous month" onPress={() => shift(-1)} />
                <MonthButton icon="chevron" label="Next month" disabled={monthKey >= today.slice(0, 7)} onPress={() => shift(1)} />
              </View>
              <View style={{ flexDirection: 'row' }}>
                {DOW.map((d, i) => (
                  <AppText key={i} variant="labelSmall" color="onSurfaceVariant" style={{ flex: 1, textAlign: 'center' }}>
                    {d}
                  </AppText>
                ))}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {cells.map((d, i) => {
                  const key = `${monthKey}-${String(d).padStart(2, '0')}`;
                  const on = d > 0 && trained.has(key);
                  return (
                    <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 3 }}>
                      {d ? (
                        <View style={{ flex: 1, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : 'transparent', borderWidth: key === today && !on ? 1 : 0, borderColor: c.outline }}>
                          <AppText variant="bodySmall" style={{ color: on ? c.onAccent : c.onSurface, fontWeight: on ? '700' : '400' }}>
                            {d}
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>
          </Surface>

          <View style={{ gap: space.md }}>
            {workouts.length === 0 ? (
              <Surface padded={false}>
                <EmptyRow icon="train" text="No workouts yet. Finish one and it shows here with your records." />
              </Surface>
            ) : null}
            {workouts.slice(0, shown).map((w) => {
              const recs = Object.keys(records[w.id] ?? {});
              const vol = workoutVolume(w);
              return (
                <Pressable key={w.id} accessibilityRole="button" accessibilityHint="Opens it to edit" onPress={() => router.push({ pathname: '/log-workout', params: { id: w.id } })} android_ripple={{ color: c.ripple }} style={{ borderRadius: radius.xl, overflow: 'hidden' }}>
                  <Surface>
                    <View style={{ gap: space.sm }}>
                      <AppText variant="labelSmall" color="onSurfaceVariant">
                        {dayLabel(w.day)}
                      </AppText>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                        <AppText variant="section" style={{ flex: 1 }} numberOfLines={1}>
                          {w.title}
                        </AppText>
                        {recs.length ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, height: 26, borderRadius: radius.full, backgroundColor: c.accentSoft }}>
                            <Icon name="trophy" size={14} color={c.accentText} />
                            <AppText variant="labelSmall" style={{ color: c.accentText, letterSpacing: 0.4 }}>
                              {recs.length} record{recs.length === 1 ? '' : 's'}
                            </AppText>
                          </View>
                        ) : null}
                      </View>
                      <AppText variant="bodySmall" color="onSurfaceVariant">
                        {[w.durationMin ? `${w.durationMin} min` : null, vol ? `${Math.round(Number(shownWeight(vol, unit))).toLocaleString()} ${unit}` : null, `${workoutSets(w)} sets`].filter(Boolean).join(' · ')}
                      </AppText>
                      <View style={{ gap: space.xxs, marginTop: space.xs }}>
                        {w.exercises.slice(0, 6).map((e) => {
                          const def = resolveExercise(e.exerciseId, e.name);
                          const best = [...workSets(setsOf(e))].sort((a, b) => setScore(b) - setScore(a))[0];
                          return (
                            <View key={e.name} style={{ flexDirection: 'row', gap: space.sm }}>
                              <AppText variant="bodySmall" style={{ flex: 1 }} numberOfLines={1}>
                                {workSets(setsOf(e)).length} × {e.name}
                              </AppText>
                              <AppText variant="bodySmall" color={records[w.id]?.[e.name] ? 'tertiary' : 'onSurfaceVariant'}>
                                {setLabel(best, unit, def.track)}
                                {def.track === 'weight' && best?.kg ? ` ${unit}` : ''}
                              </AppText>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  </Surface>
                </Pressable>
              );
            })}
            <ShowMore total={workouts.length} shown={Math.min(shown, workouts.length)} onMore={() => setShown((n) => n + PAGE)} />
          </View>
        </>
      ) : (
        <ProgressTab workouts={workouts} lifts={lifts} picked={picked} onPick={setLift} />
      )}
    </ScrollView>
  );
}

function ProgressTab({ workouts, lifts, picked, onPick }: { workouts: LoggedWorkout[]; lifts: { name: string; id?: string; sessions: number }[]; picked?: { name: string; id?: string }; onPick: (n: string) => void }) {
  const c = useTheme();
  const unit = useTrain((s) => s.unit);
  if (!picked) {
    return (
      <Surface padded={false}>
        <EmptyRow icon="trophy" text="Log a few workouts and your progress per lift shows here." />
      </Surface>
    );
  }
  const def = resolveExercise(picked.id, picked.name);
  const points = progressOf(workouts, picked.name, picked.id, 8);
  const weighted = def.track === 'weight' && points.some((p) => p.set.kg > 0);
  const val = (p: (typeof points)[number]) => (weighted ? p.set.kg : p.set.reps);
  const max = Math.max(1, ...points.map(val));
  const min = Math.min(...points.map(val));
  const first = points[0];
  const lastP = points[points.length - 1];
  const gain = first && lastP ? val(lastP) - val(first) : 0;
  const weeks = first && lastP ? Math.max(1, Math.round((Date.parse(lastP.day) - Date.parse(first.day)) / (7 * 86_400_000))) : 0;
  const gainText = !gain || points.length < 2 ? 'Keep logging to see a trend' : `${gain > 0 ? '+' : ''}${weighted ? `${shownWeight(Math.abs(gain), unit)} ${unit}` : `${gain} ${def.track === 'time' ? 's' : 'reps'}`} in ${weeks} week${weeks === 1 ? '' : 's'}`.replace('+-', '-');

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -layout.gutter }}>
        <View style={{ width: layout.gutter - space.sm }} />
        {lifts.map((l) => (
          <Chip key={l.name} label={l.name} selected={l.name === picked.name} onPress={() => onPick(l.name)} />
        ))}
        <View style={{ width: layout.gutter - space.sm }} />
      </ScrollView>
      <Surface>
        <View style={{ gap: space.lg }}>
          <View style={{ gap: space.xxs }}>
            <AppText variant="section">{picked.name}</AppText>
            <AppText variant="title" style={{ color: gain > 0 ? c.accentText : c.onSurface }}>
              {gainText}
            </AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Best set each session
            </AppText>
          </View>
          <View accessibilityLabel={`Best sets: ${points.map((p) => setLabel(p.set, unit, def.track)).join(', ')}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, height: 150 }}>
            {points.map((p, i) => {
              const h = 24 + ((val(p) - min * 0.8) / Math.max(1, max - min * 0.8)) * 100;
              const top = i === points.length - 1;
              return (
                <View key={`${p.day}-${i}`} style={{ flex: 1, alignItems: 'center', gap: space.xs }}>
                  <AppText variant="bodySmall" style={{ fontSize: 11 }} color="onSurfaceVariant">
                    {weighted ? shownWeight(p.set.kg, unit) : p.set.reps}
                  </AppText>
                  <View style={{ width: '100%', height: h, borderRadius: radius.xs, backgroundColor: top ? c.accent : c.surfaceContainerHighest }} />
                  <AppText variant="bodySmall" style={{ fontSize: 10 }} color="onSurfaceVariant">
                    {new Date(Date.parse(p.day)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                  </AppText>
                </View>
              );
            })}
          </View>
        </View>
      </Surface>
      <Section title="Your lifts">
        <Surface padded={false}>
          {lifts.map((l, i) => {
            const d = resolveExercise(l.id, l.name);
            const ps = progressOf(workouts, l.name, l.id, 50);
            const best = [...ps].sort((a, b) => setScore(b.set) - setScore(a.set))[0];
            return (
              <Pressable key={l.name} accessibilityRole="button" onPress={() => onPick(l.name)} android_ripple={{ color: c.ripple }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                <View style={{ flex: 1, gap: space.xxs }}>
                  <AppText variant="titleSmall">{l.name}</AppText>
                  <AppText variant="bodySmall" color="onSurfaceVariant">
                    Best {setLabel(best?.set, unit, d.track)}
                    {d.track === 'weight' && best?.set.kg ? ` ${unit}` : ''} · {l.sessions} session{l.sessions === 1 ? '' : 's'}
                  </AppText>
                </View>
                <Icon name="chevron" size={18} color={c.outline} />
              </Pressable>
            );
          })}
        </Surface>
      </Section>
    </>
  );
}

function MonthButton({ icon, label, onPress, disabled }: { icon: 'back' | 'chevron'; label: string; onPress: () => void; disabled?: boolean }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={6} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainerHigh, opacity: disabled ? 0.4 : 1 }}>
      <Icon name={icon} size={16} color={c.onSurface} />
    </Pressable>
  );
}
