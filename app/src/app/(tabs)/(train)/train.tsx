import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { ChatIconButton, HeaderIconButton } from '@/components/chat-button';
import { Chip } from '@/components/chip';
import { Icon } from '@/components/icon';
import { TabScreen } from '@/components/screen';
import { PhotoChip, PhotoHero, Section, Surface } from '@/components/section';
import { TabHint } from '@/components/tab-hint';
import { SplitDayCard, TemplateCard, isTimed } from '@/components/train-bits';
import { PHOTOS } from '@/lib/photos';
import { weekKey } from '@/lib/progress';
import { trainedDays } from '@/lib/quests';
import { clock } from '@/lib/train/sets';
import { startEmpty, startRoutine, startTemplate } from '@/lib/train/start';
import { findTemplate, isRestName, levelOf, listTemplates, minutesFor, type TemplateTag } from '@/lib/train/templates';
import { useDayKey } from '@/lib/use-day';
import { useGame } from '@/store/game';
import { useLiveWorkout } from '@/store/live-workout';
import { useLogs, visible } from '@/store/logs';
import { activeSplit, dayTarget, useTrain } from '@/store/train';
import { STAT_COLORS, alpha, layout, space, useTheme } from '@/theme';

const FILTERS: { value: 'all' | TemplateTag; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'gym', label: 'Gym' },
  { value: 'home', label: 'Home' },
  { value: 'plan', label: 'Plans' },
];

const daysAgo = (at: number) => {
  const d = Math.floor((Date.now() - at) / 86_400_000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? new Date(at).toLocaleDateString(undefined, { weekday: 'short' }) : `${d} days ago`;
};

export default function TrainScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const profileLevel = useGame((s) => s.profile?.trainingLevel);
  const table = useLogs((s) => s.workouts);
  const setup = useTrain();
  const live = useLiveWorkout((s) => s.live);
  const today = useDayKey();
  const [filter, setFilter] = useState<'all' | TemplateTag>('all');
  // A running workout shows its clock on the hero.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [live]);

  const workouts = useMemo(() => visible(table), [table]);
  if (!plan) return null;

  const level = setup.level ?? levelOf(profileLevel);
  const split = activeSplit(setup, plan);
  const target = setup.daysPerWeek ?? plan.training.daysPerWeek;
  const thisWeek = workouts.filter((w) => weekKey(new Date(w.at)) === weekKey()).length;
  const doneToday = workouts.some((w) => w.day === today);
  // One step along the split per training day, carried across weeks (see trainedDays).
  const nextIndex = split.length ? trainedDays(workouts) % split.length : 0;
  const lastIndex = split.length ? (nextIndex + split.length - 1) % split.length : -1;
  const day = split[nextIndex];
  const target0 = dayTarget(day, setup.routines);
  const tpl = target0?.kind === 'template' ? findTemplate(target0.id) : undefined;
  const routine = target0?.kind === 'routine' ? target0.routine : undefined;
  const items = routine?.items ?? tpl?.items ?? [];
  const weekDone = thisWeek >= target;
  const rest = day ? isRestName(day.name) : false;
  const heroName = day?.name ?? 'Your workout';
  const heroMeta = items.length ? `${items.length} exercises · about ${minutesFor(items, routine ? 'intermediate' : level, isTimed)} min · +Strength XP` : '+Strength XP for every session';
  const chipLabel = live ? 'Workout running' : weekDone ? `Week done · ${thisWeek} of ${target}` : doneToday ? `Next up · ${thisWeek} of ${target} this week` : `Today · ${thisWeek} of ${target} done this week`;

  const startToday = () => {
    if (live) return router.push('/workout');
    if (routine) return startRoutine(routine);
    if (tpl) return startTemplate(tpl.id, level);
    startEmpty(day?.name ?? 'Workout');
  };
  const openDay = (i: number) => {
    const t = dayTarget(split[i], setup.routines);
    if (t?.kind === 'template') router.push({ pathname: '/template', params: { id: t.id } });
    else if (t?.kind === 'routine') router.push({ pathname: '/routine', params: { id: t.routine.id } });
    else router.push('/split');
  };

  return (
    <TabScreen
      eyebrow={`${target} days a week`}
      title="Train"
      accessory={
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <HeaderIconButton icon="history" label="Workout history" onPress={() => router.push('/history')} />
          <ChatIconButton />
        </View>
      }>
      <TabHint tab="train" />

      <PhotoHero source={tpl ? PHOTOS[tpl.photo] : PHOTOS.barbell} height={300} top={<PhotoChip label={chipLabel} />}>
        <View style={{ gap: space.sm }}>
          <AppText variant="displaySmall" numberOfLines={2} style={{ color: c.onPhoto, fontSize: 32, lineHeight: 38 }}>
            {live ? live.title : heroName}
          </AppText>
          <AppText variant="bodySmall" style={{ color: alpha(c.onPhoto, 0.85) }}>
            {live ? `${clock(Math.max(0, now - live.startedAt) / 1000)} · ${live.exercises.length} exercises` : rest ? 'Recover today: a walk and some stretching' : heroMeta}
          </AppText>
          {!live && tpl?.muscles.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
              {tpl.muscles.slice(0, 4).map((m) => (
                <PhotoChip key={m} label={m} />
              ))}
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Button label={live ? 'Resume workout' : rest ? 'Start mobility' : weekDone ? 'Log a bonus session' : 'Start workout'} fullWidth onPress={startToday} tone={{ bg: c.onPhoto, fg: c.photoInk }} />
          </View>
          {live ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change today's workout"
              onPress={() => router.push('/split')}
              style={({ pressed }) => ({ height: 56, paddingHorizontal: space.lg, borderRadius: 28, flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: c.photoGlass, opacity: pressed ? 0.8 : 1 })}>
              <Icon name="swap" size={18} color={c.onPhoto} />
              <AppText variant="label" style={{ color: c.onPhoto }}>
                Change
              </AppText>
            </Pressable>
          )}
        </View>
      </PhotoHero>

      <Section title="Your split" action={<Button label="Edit" size="sm" variant="text" icon="edit" onPress={() => router.push('/split')} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -layout.gutter }}>
          <View style={{ width: layout.gutter - space.sm }} />
          {split.map((d, i) => {
            const label = `DAY ${i + 1}${i === nextIndex && !doneToday ? ' · TODAY' : i === lastIndex && doneToday ? ' · DONE' : i === nextIndex ? ' · NEXT' : ''}`;
            return <SplitDayCard key={`${d.name}-${i}`} label={label} name={d.name} today={i === nextIndex} onPress={() => openDay(i)} />;
          })}
          {split.length ? null : <SplitDayCard label="NO SPLIT YET" name="Pick your days" today onPress={() => router.push('/split')} />}
          <View style={{ width: layout.gutter - space.sm }} />
        </ScrollView>
        {setup.split ? null : (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Kairo&apos;s suggestion from your plan. Tap Edit to pick any workout for any day.
          </AppText>
        )}
      </Section>

      <Section title="Day templates" action={<AppText variant="bodySmall" color="onSurfaceVariant">Each comes with a guide</AppText>}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -layout.gutter }}>
          <View style={{ width: layout.gutter - space.sm }} />
          {FILTERS.map((f) => (
            <Chip key={f.value} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />
          ))}
          <View style={{ width: layout.gutter - space.sm }} />
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }} style={{ marginHorizontal: -layout.gutter }}>
          <View style={{ width: layout.gutter - space.md }} />
          {listTemplates(filter).map((t) => (
            <TemplateCard key={t.id} template={t} level={level} onPress={() => router.push({ pathname: '/template', params: { id: t.id } })} />
          ))}
          <View style={{ width: layout.gutter - space.md }} />
        </ScrollView>
      </Section>

      <Section title="My workouts" action={<Button label="Exercise" size="sm" variant="text" icon="add" onPress={() => router.push({ pathname: '/exercise-pick', params: { to: 'library' } })} />}>
        <Surface padded={false}>
          {setup.routines.map((r, i) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              accessibilityLabel={`${r.name}, ${r.items.length} exercises`}
              onPress={() => router.push({ pathname: '/routine', params: { id: r.id } })}
              android_ripple={{ color: c.ripple }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 68, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
              <IconTile icon="train" color={STAT_COLORS.strength} size={38} />
              <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
                <AppText variant="titleSmall" numberOfLines={1}>
                  {r.name}
                </AppText>
                <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                  {r.items.length} exercises · {r.lastDone ? `last done ${daysAgo(r.lastDone)}` : `about ${minutesFor(r.items, 'intermediate', isTimed)} min`}
                </AppText>
              </View>
              <Icon name="chevron" size={18} color={c.outline} />
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/routine')}
            android_ripple={{ color: c.ripple }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 68, borderTopWidth: setup.routines.length ? 1 : 0, borderTopColor: c.hairline }}>
            <View style={{ width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.outline }}>
              <Icon name="add" size={18} color={c.onSurfaceVariant} />
            </View>
            <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
              <AppText variant="titleSmall">Build a workout</AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                Pick exercises, or start from a template
              </AppText>
            </View>
          </Pressable>
        </Surface>
        <Button label={live ? 'Resume your workout' : 'Start an empty workout'} variant="tonal" icon="start" onPress={() => (live ? router.push('/workout') : startEmpty())} />
      </Section>
    </TabScreen>
  );
}
