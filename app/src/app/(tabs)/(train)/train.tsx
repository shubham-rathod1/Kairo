import { Image, type ImageSource } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChatIconButton, HeaderIconButton } from '@/components/chat-button';
import { Icon } from '@/components/icon';
import { TabScreen } from '@/components/screen';
import { PhotoChip, PhotoHero, Section, Surface } from '@/components/section';
import { TabHint } from '@/components/tab-hint';
import { isTimed, workoutPhoto } from '@/components/train-bits';
import { PHOTOS } from '@/lib/photos';
import { clock } from '@/lib/train/sets';
import { startEmpty, startRoutine, startTemplate } from '@/lib/train/start';
import { levelOf, listTemplates, minutesFor } from '@/lib/train/templates';
import { WEEKDAYS, WEEKDAYS_LONG, daysLabel, hasDay, missedDay, shortName, weekCount, weekStatus, whenLabel, type WeekDay } from '@/lib/train/week';
import { useDayKey } from '@/lib/use-day';
import { useGame } from '@/store/game';
import { useLiveWorkout } from '@/store/live-workout';
import { useLogs, visible } from '@/store/logs';
import { useTrain, weekRoutines, type Routine } from '@/store/train';
import { alpha, layout, radius, space, useTheme } from '@/theme';

const openWorkout = (r: Routine) => router.push({ pathname: '/routine', params: { id: r.id } });
/** Workouts with days first, in weekday order; ones without a day after. */
const firstDay = (r: Routine) => {
  for (let i = 0; i < 7; i++) if (hasDay(r.days, i)) return i;
  return 99;
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Train: today's workout on top, this week at a glance, your workouts (each with its days) and Kairo's
 * templates. Days live on each workout; there is no separate split.
 */
export default function TrainScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const profileLevel = useGame((s) => s.profile?.trainingLevel);
  const table = useLogs((s) => s.workouts);
  const setup = useTrain();
  const live = useLiveWorkout((s) => s.live);
  const todayKey = useDayKey();
  const [now, setNow] = useState(() => Date.now());
  const [picked, setPicked] = useState<number | null>(null);
  const level = setup.level ?? levelOf(profileLevel);

  // A running workout shows its clock on the hero.
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [live]);

  const routines = useMemo(() => weekRoutines(setup, plan, level), [setup, plan, level]);
  // Older installs and new accounts: save the week worked out from the older split, once.
  useEffect(() => {
    if (!setup.seeded && plan) useTrain.getState().seedWeek(routines);
  }, [setup.seeded, plan, routines]);

  const workouts = useMemo(() => visible(table), [table]);
  // todayKey changes at midnight, which is when the week can change.
  const week = useMemo(() => weekStatus(routines, workouts.map((w) => w.day), new Date(`${todayKey}T12:00:00`)), [routines, workouts, todayKey]);
  const count = weekCount(week);
  const todayIndex = week.findIndex((d) => d.isToday);
  const sel = week[picked ?? todayIndex] ?? week[todayIndex]!;
  const missed = missedDay(week);
  const mine = useMemo(() => [...routines].sort((a, b) => firstDay(a) - firstDay(b)), [routines]);
  // Rest & mobility goes last: it is not a training day.
  const templates = listTemplates('all')
    .filter((t) => !t.days)
    .sort((a, b) => Number(a.id === 'rest') - Number(b.id === 'rest'));

  const metaOf = (r: Routine) => (r.items.length ? `${plural(r.items.length, 'exercise')} · about ${minutesFor(r.items, 'intermediate', isTimed)} min` : 'No exercises yet');
  const today = new Date(`${todayKey}T12:00:00`);

  let hero: { photo: ImageSource; chip: string; title: string; meta: string; cta: string; onCta: () => void; edit?: Routine };
  if (live) {
    hero = { photo: PHOTOS.barbell, chip: 'Workout running', title: live.title, meta: `${clock(Math.max(0, now - live.startedAt) / 1000)} · ${plural(live.exercises.length, 'exercise')}`, cta: 'Resume workout', onCta: () => router.push('/workout') };
  } else if (sel.state === 'done') {
    const logs = workouts.filter((w) => w.day === sel.key);
    const mins = logs.reduce((n, w) => n + (w.durationMin ?? 0), 0);
    hero = {
      photo: workoutPhoto(sel.workout),
      chip: `${sel.isToday ? 'Today' : WEEKDAYS_LONG[sel.index]} · done`,
      title: logs.map((w) => w.title).join(' + ') || 'Workout',
      meta: [mins ? `${mins} min` : null, plural(logs.reduce((n, w) => n + w.exercises.length, 0), 'exercise')].filter(Boolean).join(' · '),
      cta: 'See history',
      onCta: () => router.push('/history'),
    };
  } else if (sel.workout) {
    const r = sel.workout;
    hero = {
      photo: workoutPhoto(r),
      chip: sel.isToday ? `Today · ${WEEKDAYS_LONG[sel.index]}` : `${WEEKDAYS_LONG[sel.index]} · ${sel.state === 'missed' ? 'missed' : 'planned'}`,
      title: r.name,
      meta: sel.isToday ? `${metaOf(r)} · +Strength XP` : metaOf(r),
      cta: sel.isToday ? 'Start workout' : sel.state === 'missed' ? 'Do it now' : 'Do it today instead',
      onCta: () => startRoutine(r),
      edit: r,
    };
  } else if (sel.isToday && missed?.workout) {
    const r = missed.workout;
    const when = whenLabel(missed, today);
    hero = { photo: workoutPhoto(r), chip: `Rest day · missed ${when}`, title: r.name, meta: `Missed it ${when}? Do it now, or rest today.`, cta: `Do ${r.name} now`, onCta: () => startRoutine(r), edit: r };
  } else {
    hero = {
      photo: PHOTOS.meditate,
      chip: `${sel.isToday ? 'Today' : WEEKDAYS_LONG[sel.index]} · rest day`,
      title: 'Rest day',
      meta: routines.length ? 'Walk, stretch, sleep well. Want to train anyway? Start any workout below.' : 'Pick a template below and give it a day.',
      cta: 'Start mobility',
      onCta: () => startTemplate('rest', level),
    };
  }

  return (
    <TabScreen
      eyebrow={count.planned ? `${count.planned} day${count.planned === 1 ? '' : 's'} a week` : 'Your training'}
      title="Train"
      accessory={
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <HeaderIconButton icon="history" label="Workout history" onPress={() => router.push('/history')} />
          <ChatIconButton />
        </View>
      }>
      <TabHint tab="train" />

      <PhotoHero source={hero.photo} height={300} top={<PhotoChip label={hero.chip} />}>
        <View style={{ gap: space.sm }}>
          <AppText variant="displaySmall" numberOfLines={2} style={{ color: c.onPhoto, fontSize: 30, lineHeight: 36 }}>
            {hero.title}
          </AppText>
          <AppText variant="bodySmall" style={{ color: alpha(c.onPhoto, 0.88) }}>
            {hero.meta}
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Button label={hero.cta} icon={sel.state === 'done' && !live ? undefined : 'start'} fullWidth onPress={hero.onCta} tone={{ bg: c.onPhoto, fg: c.photoInk }} />
          </View>
          {hero.edit && !live ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit ${hero.edit.name}`}
              onPress={() => openWorkout(hero.edit!)}
              style={({ pressed }) => ({ height: 56, paddingHorizontal: space.lg, borderRadius: 28, flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: c.photoGlass, opacity: pressed ? 0.8 : 1 })}>
              <Icon name="edit" size={18} color={c.onPhoto} />
              <AppText variant="label" style={{ color: c.onPhoto }}>
                Edit
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </PhotoHero>

      <Surface>
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <AppText variant="titleSmall" style={{ flex: 1 }}>
              This week
            </AppText>
            <AppText variant="label" style={{ color: c.accentText }}>
              {count.planned ? `${count.done} of ${count.planned} done${count.done > count.planned ? ' · extra day' : ''}` : `${count.done} done`}
            </AppText>
          </View>
          <View style={{ flexDirection: 'row', gap: space.xxs }}>
            {week.map((d) => (
              <DayButton key={d.key} day={d} selected={d.index === sel.index} onPress={() => setPicked(d.index === todayIndex ? null : d.index)} />
            ))}
          </View>
        </View>
      </Surface>

      <Section title="My workouts" action={<Button label="New" size="sm" variant="text" icon="add" onPress={() => router.push('/routine')} />}>
        <Surface padded={false}>
          {mine.map((r, i) => (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: space.md, minHeight: 72, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${r.name}. ${daysLabel(r.days) || 'No day yet'}. Open to edit`} onPress={() => openWorkout(r)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
                <Image source={workoutPhoto(r)} contentFit="cover" style={{ width: 48, height: 48, borderRadius: 14 }} accessibilityIgnoresInvertColors />
                <View style={{ flex: 1, gap: space.xs }}>
                  <AppText variant="titleSmall" numberOfLines={1}>
                    {r.name}
                  </AppText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs }}>
                    {WEEKDAYS.filter((_, d) => hasDay(r.days, d)).map((d) => (
                      <View key={d} style={{ height: 20, paddingHorizontal: 7, borderRadius: 10, justifyContent: 'center', backgroundColor: c.accentSoft }}>
                        <AppText variant="labelSmall" style={{ color: c.accentText, letterSpacing: 0, textTransform: 'none' }}>
                          {d}
                        </AppText>
                      </View>
                    ))}
                    <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                      {r.days ? plural(r.items.length, 'exercise') : `No day yet · ${plural(r.items.length, 'exercise')}`}
                    </AppText>
                  </View>
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Start ${r.name}`}
                disabled={!!live || !r.items.length}
                onPress={() => startRoutine(r)}
                style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary, opacity: live || !r.items.length ? 0.35 : 1 }}>
                <Icon name="start" size={16} color={c.onPrimary} />
              </Pressable>
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={() => router.push('/routine')} android_ripple={{ color: c.ripple }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 72, borderTopWidth: mine.length ? 1 : 0, borderTopColor: c.hairline }}>
            <View style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.outline }}>
              <Icon name="add" size={18} color={c.onSurfaceVariant} />
            </View>
            <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
              <AppText variant="titleSmall">Build your own</AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                Name it, add exercises, pick days
              </AppText>
            </View>
          </Pressable>
        </Surface>
      </Section>

      <Section title="Kairo templates" action={<AppText variant="bodySmall" color="onSurfaceVariant">Tap to use or change</AppText>}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }} style={{ marginHorizontal: -layout.gutter }}>
          <View style={{ width: layout.gutter - space.md }} />
          {templates.map((t) => {
            const copy = routines.find((r) => r.templateId === t.id);
            return (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                accessibilityLabel={`${t.name}, ${t.items.length} moves${copy ? ', in My workouts' : ''}`}
                onPress={() => (copy ? openWorkout(copy) : router.push({ pathname: '/routine', params: { template: t.id } }))}
                style={{ width: 140, height: 150, borderRadius: radius.lg, overflow: 'hidden' }}>
                <Image source={PHOTOS[t.photo]} contentFit="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} accessibilityIgnoresInvertColors />
                <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,12,15,0.4)' }} />
                {copy ? (
                  <View style={{ position: 'absolute', top: space.sm, left: space.sm, height: 22, paddingHorizontal: space.sm, borderRadius: 11, justifyContent: 'center', backgroundColor: c.accent }}>
                    <AppText variant="labelSmall" style={{ color: c.onAccent, fontSize: 10, letterSpacing: 0.3 }}>
                      IN MY WORKOUTS
                    </AppText>
                  </View>
                ) : null}
                <View style={{ position: 'absolute', left: space.md, right: space.md, bottom: space.md }}>
                  <AppText variant="titleSmall" numberOfLines={1} style={{ color: c.onPhoto }}>
                    {t.name}
                  </AppText>
                  <AppText variant="bodySmall" numberOfLines={1} style={{ color: alpha(c.onPhoto, 0.88), fontSize: 12 }}>
                    {t.items.length} moves · {minutesFor(t.items, level, isTimed)} min
                  </AppText>
                </View>
              </Pressable>
            );
          })}
          <View style={{ width: layout.gutter - space.md }} />
        </ScrollView>
      </Section>

      <Button label={live ? 'Resume your workout' : 'Just log something quick'} variant="text" icon={live ? 'start' : 'forward'} onPress={() => (live ? router.push('/workout') : startEmpty())} />
    </TabScreen>
  );
}

/** One day in This week: its letters, a mark (tick when trained, ring when planned, dashed when missed), and the workout's short name. */
function DayButton({ day, selected, onPress }: { day: WeekDay<Routine>; selected: boolean; onPress: () => void }) {
  const c = useTheme();
  const { state, workout } = day;
  const fg = selected ? c.onPrimary : state === 'rest' ? c.onSurfaceVariant : c.onSurface;
  const said = state === 'done' ? 'done' : state === 'missed' ? 'missed' : state === 'today' ? 'today' : state === 'planned' ? 'planned' : 'rest day';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${WEEKDAYS_LONG[day.index]}, ${workout ? workout.name : 'rest'}, ${said}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{ flex: 1, height: 76, paddingVertical: space.xs, borderRadius: radius.md, alignItems: 'center', justifyContent: 'space-between', backgroundColor: selected ? c.primary : day.isToday ? c.accentSoft : 'transparent' }}>
      <AppText variant="labelSmall" style={{ color: fg, letterSpacing: 0.3 }}>
        {WEEKDAYS[day.index]}
      </AppText>
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: state === 'done' ? c.accent : 'transparent',
          borderWidth: state === 'done' || state === 'rest' ? 0 : 1.5,
          borderStyle: state === 'missed' ? 'dashed' : 'solid',
          borderColor: selected ? c.onPrimary : state === 'today' ? c.accent : c.outline,
        }}>
        {state === 'done' ? <Icon name="check" size={14} color={c.onAccent} /> : state === 'rest' ? <Icon name="sleep" size={13} color={fg} /> : null}
      </View>
      <AppText variant="bodySmall" numberOfLines={1} style={{ color: fg, fontSize: 10, paddingHorizontal: 2 }}>
        {workout ? shortName(workout.name) : 'Rest'}
      </AppText>
    </Pressable>
  );
}
