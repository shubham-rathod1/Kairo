import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Avatar } from '@/components/avatar';
import { WeekStrip } from '@/components/bits';
import { DailyReportCard } from '@/components/daily-report';
import { Icon } from '@/components/icon';
import { JournalCard } from '@/components/journal-card';
import { LevelUp } from '@/components/level-up';
import { NextMoveCard } from '@/components/next-move-card';
import { ProgressRing } from '@/components/progress-ring';
import { Button } from '@/components/button';
import { QuestEditRow, QuestRow } from '@/components/quest-row';
import { ReminderPrompt } from '@/components/reminder-prompt';
import { Section, Surface } from '@/components/section';
import { TabScreen } from '@/components/screen';
import { StatusCard } from '@/components/status-card';
import { GuidedTour, TourSpot } from '@/components/tour';
import { UpdateBanner } from '@/components/update-banner';
import { nextMove } from '@/lib/next-move';
import { dayKey, levelFromXp, tierForLevel } from '@/lib/progress';
import { clock } from '@/lib/quest-alarms';
import { askRemoveQuest } from '@/lib/quest-actions';
import { loggerFor } from '@/lib/quests';
import { isOneOffQuest, periodKey, streak, useGame, useToday, type ActiveQuest } from '@/store/game';
import { useGuide } from '@/store/guide';
import { useJournal } from '@/store/journal';
import { useQuestAlarms } from '@/store/quest-alarms';
import { HERO, TIER_COLORS, alpha, space, useTheme } from '@/theme';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function QuestsScreen() {
  const c = useTheme();
  const profile = useGame((s) => s.profile);
  const { quests, training, workedOutToday } = useToday();
  const journaledToday = useJournal((s) => Object.values(s.entries).some((e) => e.day === dayKey()));
  const done = useGame((s) => s.done);
  const totalXp = useGame((s) => s.totalXp);
  const activeDays = useGame((s) => s.activeDays);
  const toggle = useGame((s) => s.toggleQuest);
  const pendingLevelUp = useGame((s) => s.pendingLevelUp);
  const clearLevelUp = useGame((s) => s.clearLevelUp);

  const isDone = (id: string, key: string) => (done[key] ?? []).includes(id);
  const daily = quests.filter((q) => q.cadence === 'daily');
  const weekly = quests.filter((q) => q.cadence === 'weekly');
  const cleared = daily.filter((q) => isDone(q.id, periodKey(q))).length;
  const xpToday = daily.filter((q) => isDone(q.id, periodKey(q))).reduce((n, q) => n + q.xp, 0);
  const xpLeft = daily.reduce((n, q) => n + q.xp, 0) - xpToday;
  const allClear = daily.length > 0 && cleared === daily.length;
  const tier = tierForLevel(levelFromXp(totalXp).level);
  const colors = TIER_COLORS[tier.id] ?? [c.accentStart, c.accentEnd];
  const name = profile?.name ?? '';
  const alarms = useQuestAlarms((s) => s.alarms);
  const alarmOf = (id: string) => {
    const a = alarms[id];
    return a?.on ? clock(a.minutes - a.lead) : undefined;
  };
  const openerFor = (q: (typeof quests)[number]) => {
    const route = loggerFor(q);
    return route ? () => router.push({ pathname: route, params: { from: 'quests' } }) : undefined;
  };
  // Edit mode per section: rename / remove on each row, "Add quest" at the end. Ticking is off meanwhile.
  const [editing, setEditing] = useState<'daily' | 'weekly' | null>(null);
  const editQuest = (q: ActiveQuest) => router.push({ pathname: '/quest-edit', params: { id: q.id } });
  const addQuest = (cadence: 'daily' | 'weekly') => router.push({ pathname: '/quest-edit', params: { cadence } });
  const setAlarm = (q: ActiveQuest) => router.push({ pathname: '/quest-alarm', params: { id: q.id } });
  // Long-press menu. Android dialogs hold three buttons, so Cancel is a tap outside there.
  const questMenu = (q: ActiveQuest) => {
    if (process.env.EXPO_OS === 'web') return editQuest(q);
    const options = [
      ...(isOneOffQuest(q.id) ? [] : [{ text: 'Set alarm', onPress: () => setAlarm(q) }]),
      { text: 'Edit', onPress: () => editQuest(q) },
      { text: 'Remove', style: 'destructive' as const, onPress: () => askRemoveQuest(q) },
    ];
    Alert.alert(q.title, undefined, process.env.EXPO_OS === 'ios' ? [...options, { text: 'Cancel', style: 'cancel' }] : options, { cancelable: true });
  };
  const editToggle = (section: 'daily' | 'weekly') => (
    <Pressable accessibilityRole="button" onPress={() => setEditing(editing === section ? null : section)} hitSlop={10}>
      <AppText variant="labelSmall" color="primary">
        {editing === section ? 'Done' : 'Edit'}
      </AppText>
    </Pressable>
  );
  const questList = (list: ActiveQuest[], section: 'daily' | 'weekly') =>
    editing === section ? (
      <View style={{ gap: space.sm }}>
        {list.map((q) => (
          <QuestEditRow key={q.id} quest={q} onRename={() => editQuest(q)} onRemove={() => askRemoveQuest(q)} />
        ))}
        <Button label="Add quest" variant="text" size="sm" icon="add" onPress={() => addQuest(section)} />
      </View>
    ) : (
      <View style={{ gap: space.sm }}>
        {list.map((q, i) => {
          const row = <QuestRow key={q.id} quest={q} done={isDone(q.id, periodKey(q))} onToggle={() => toggle(q.id)} onOpen={openerFor(q)} onAlarm={() => questMenu(q)} alarm={alarmOf(q.id)} />;
          return i === 0 && section === 'daily' ? (
            <TourSpot key={q.id} id="quest">
              {row}
            </TourSpot>
          ) : (
            row
          );
        })}
      </View>
    );
  const move = nextMove({
    hour: new Date().getHours(),
    training,
    workedOutToday,
    journaledToday,
    daily: daily.map((q) => ({ id: q.id, title: q.title, xp: q.xp, done: isDone(q.id, periodKey(q)), logger: loggerFor(q) })),
  });
  // First-run guide: once per device (Settings can replay it), after the screen has laid out.
  const tourSeen = useGuide((s) => s.tourSeen);
  const finishTour = useGuide((s) => s.finishTour);
  const [tourReady, setTourReady] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (tourSeen) return;
      const t = setTimeout(() => setTourReady(true), 700);
      return () => {
        clearTimeout(t);
        setTourReady(false);
      };
    }, [tourSeen]),
  );
  const scrollRef = useRef<ScrollView>(null);
  const offset = useRef(0);
  const [tourScroll] = useState(() => ({
    offset: () => offset.current,
    to: (y: number) => {
      offset.current = y;
      scrollRef.current?.scrollTo({ y, animated: false });
    },
  }));
  const eveningReport = new Date().getHours() >= 20 && !(move.action && 'route' in move.action && (move.action.route === '/journal/new' || move.action.route === '/log-workout'));
  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <>
      <TabScreen
        eyebrow={date}
        title={`${greeting()}${name ? `, ${name.split(' ')[0]}` : ''}`}
        glow={colors[0]}
        scrollRef={scrollRef}
        onScrollY={(y) => {
          offset.current = y;
        }}
        accessory={
          <Pressable accessibilityRole="button" accessibilityLabel="Open status" onPress={() => router.navigate('/status')} hitSlop={8}>
            <Avatar name={name} colors={colors} />
          </Pressable>
        }>
        <UpdateBanner />

        <TourSpot id="level">
          <StatusCard name={name} totalXp={totalXp} streak={streak(activeDays)} />
        </TourSpot>

        <TourSpot id="today">
          <Surface tint={allClear ? alpha(c.success, 0.12) : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
              <ProgressRing progress={daily.length ? cleared / daily.length : 0} size={64} stroke={7} colors={[c.success, c.secondary]}>
                {allClear ? (
                  <Icon name="check" size={28} color={c.success} />
                ) : (
                  <AppText variant="number" style={{ fontSize: 17 }}>
                    {cleared}/{daily.length}
                  </AppText>
                )}
              </ProgressRing>
              <View style={{ flex: 1, gap: space.xxs }}>
                <AppText variant="title">{allClear ? 'Day cleared' : 'Today'}</AppText>
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  {allClear ? `+${xpToday} XP earned. Come back tomorrow to keep the streak.` : `+${xpToday} XP earned · ${xpLeft} XP still on the table`}
                </AppText>
              </View>
            </View>
            <View style={{ height: 1, backgroundColor: c.hairline, marginVertical: space.lg }} />
            <WeekStrip activeDays={activeDays} colors={HERO.streak} />
          </Surface>
        </TourSpot>

        <ReminderPrompt />

        <TourSpot id="journal">
          <JournalCard />
        </TourSpot>

        {/* Only when it adds something: a plain "Mark done" would just repeat the first quest row below. */}
        {/* After 8 PM the day's report takes this slot, unless the next move is the journal or a workout. */}
        {eveningReport ? (
          <DailyReportCard />
        ) : move.action && 'questId' in move.action ? null : (
          <TourSpot id="next">
            <NextMoveCard
              move={move}
              onMarkDone={(id) => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                toggle(id);
              }}
            />
          </TourSpot>
        )}

        <Section
          title="Daily quests"
          action={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              {editing === 'daily' ? null : (
                <AppText variant="labelSmall" color={allClear ? 'success' : 'onSurfaceVariant'}>
                  {cleared} of {daily.length}
                </AppText>
              )}
              {editToggle('daily')}
            </View>
          }>
          {questList(daily, 'daily')}
        </Section>

        <Section title="Weekly quests" action={weekly.length || editing === 'weekly' ? editToggle('weekly') : undefined}>
          {weekly.length || editing === 'weekly' ? (
            questList(weekly, 'weekly')
          ) : (
            <Button label="Add a weekly quest" variant="text" size="sm" icon="add" onPress={() => addQuest('weekly')} />
          )}
        </Section>
      </TabScreen>
      <LevelUp level={pendingLevelUp} onClose={clearLevelUp} />
      <GuidedTour visible={!tourSeen && tourReady && pendingLevelUp === null} onDone={finishTour} scroll={tourScroll} />
    </>
  );
}
