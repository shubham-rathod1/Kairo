import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChatIconButton } from '@/components/chat-button';
import { Avatar } from '@/components/avatar';
import { WeekStrip } from '@/components/bits';
import { DayCleared } from '@/components/celebration';
import { DailyReportCard } from '@/components/daily-report';
import { Icon } from '@/components/icon';
import { JournalCard } from '@/components/journal-card';
import { LevelUp } from '@/components/level-up';
import { NextMoveCard } from '@/components/next-move-card';
import { ProgressRing } from '@/components/progress-ring';
import { Button } from '@/components/button';
import { FoldRow, ShowAll } from '@/components/fold';
import { QuestEditRow, QuestRow } from '@/components/quest-row';
import { ReminderPrompt } from '@/components/reminder-prompt';
import { EmptyState, Section, Surface } from '@/components/section';
import { TabScreen } from '@/components/screen';
import { StatusCard } from '@/components/status-card';
import { GuidedTour, TourSpot } from '@/components/tour';
import { UpdateBanner } from '@/components/update-banner';
import { GROUP_OVER, OPEN_CAP, SHORT_LIST, groupBy, questLayout } from '@/lib/list-view';
import { nextMove } from '@/lib/next-move';
import { STAT_META, dayKey, levelFromXp, tierForLevel } from '@/lib/progress';
import { clock } from '@/lib/quest-alarms';
import { askRemoveQuest } from '@/lib/quest-actions';
import { loggerFor } from '@/lib/quests';
import { isOneOffQuest, periodKey, streak, useGame, useToday, type ActiveQuest } from '@/store/game';
import { useGuide } from '@/store/guide';
import { useJournal } from '@/store/journal';
import { useQuestAlarms } from '@/store/quest-alarms';
import { HERO, STAT_COLORS, TIER_COLORS, alpha, space, useTheme } from '@/theme';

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
  // Peak moment: celebrate when the last daily quest is ticked on this visit (not when the tab opens already cleared).
  const wasClear = useRef(allClear);
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (allClear && !wasClear.current) setCelebrate(true);
    wasClear.current = allClear;
  }, [allClear]);
  const closeCelebrate = useCallback(() => setCelebrate(false), []);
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
  // Long lists stay short: open quests first (capped), done ones folded behind one row. A quest ticked
  // on this visit stays in place so its tick animates; it joins the done group next time the tab opens.
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set());
  const [expanded, setExpanded] = useState<Record<'daily' | 'weekly', boolean>>({ daily: false, weekly: false });
  const [doneOpen, setDoneOpen] = useState<Record<'daily' | 'weekly', boolean>>({ daily: false, weekly: false });
  useFocusEffect(
    useCallback(
      () => () => {
        setKept(new Set());
        setExpanded({ daily: false, weekly: false });
        setDoneOpen({ daily: false, weekly: false });
      },
      [],
    ),
  );
  const tick = (q: ActiveQuest) => {
    if (!isDone(q.id, periodKey(q))) setKept((k) => new Set(k).add(q.id));
    toggle(q.id);
  };
  const editToggle = (section: 'daily' | 'weekly', count: number) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => (editing !== section && count > GROUP_OVER ? router.push({ pathname: '/quest-list', params: { cadence: section } }) : setEditing(editing === section ? null : section))}
      hitSlop={10}>
      <AppText variant="labelSmall" color="primary">
        {editing === section ? 'Done' : 'Edit'}
      </AppText>
    </Pressable>
  );
  const row = (q: ActiveQuest) => <QuestRow key={q.id} quest={q} done={isDone(q.id, periodKey(q))} onToggle={() => tick(q)} onOpen={openerFor(q)} onAlarm={() => questMenu(q)} alarm={alarmOf(q.id)} />;
  const questList = (list: ActiveQuest[], section: 'daily' | 'weekly') => {
    if (editing === section) {
      return (
        <View style={{ gap: space.sm }}>
          {list.map((q) => (
            <QuestEditRow key={q.id} quest={q} onRename={() => editQuest(q)} onRemove={() => askRemoveQuest(q)} />
          ))}
          <Button label="Add quest" variant="text" size="sm" icon="add" onPress={() => addQuest(section)} />
        </View>
      );
    }
    const open = expanded[section];
    const view = questLayout(list, (q) => isDone(q.id, periodKey(q)), kept, open);
    const rows = (items: ActiveQuest[], first: boolean) =>
      items.map((q, i) =>
        first && i === 0 && section === 'daily' ? (
          <TourSpot key={q.id} id="quest">
            {row(q)}
          </TourSpot>
        ) : (
          row(q)
        ),
      );
    const groups = open && view.shown.length > GROUP_OVER ? groupBy(view.shown, (q) => q.stat) : null;
    return (
      <View style={{ gap: space.sm }}>
        {groups
          ? groups.map((g, gi) => (
              <View key={g.key} style={{ gap: space.sm }}>
                <AppText variant="labelSmall" style={{ color: STAT_COLORS[g.key], paddingHorizontal: space.xs, paddingTop: gi ? space.sm : 0 }}>
                  {STAT_META[g.key].label} · {g.items.length}
                </AppText>
                {rows(g.items, gi === 0)}
              </View>
            ))
          : rows(view.shown, true)}
        <ShowAll hidden={view.hidden} expanded={open && list.length > SHORT_LIST && view.shown.length > OPEN_CAP} onToggle={() => setExpanded((e) => ({ ...e, [section]: !open }))} />
        {view.done.length ? (
          <>
            <FoldRow
              label={section === 'daily' ? 'Done today' : 'Done this week'}
              count={view.done.length}
              open={doneOpen[section]}
              onToggle={() => setDoneOpen((d) => ({ ...d, [section]: !d[section] }))}
            />
            {doneOpen[section] ? view.done.map(row) : null}
          </>
        ) : null}
      </View>
    );
  };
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
  const date = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const firstName = name.split(' ')[0];

  return (
    <>
      <TabScreen
        eyebrow={firstName ? `${greeting()} · ${date}` : date}
        title={firstName || greeting()}
        glow={colors[0]}
        scrollRef={scrollRef}
        onScrollY={(y) => {
          offset.current = y;
        }}
        accessory={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <ChatIconButton />
            <Pressable accessibilityRole="button" accessibilityLabel="Open status" onPress={() => router.navigate('/status')} hitSlop={8}>
              <Avatar name={name} colors={colors} />
            </Pressable>
          </View>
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
                  {allClear ? `+${xpToday} XP earned. Come back tomorrow to keep the streak.` : `+${xpToday} XP earned · ${xpLeft} XP left today`}
                </AppText>
              </View>
            </View>
            <View style={{ height: 1, backgroundColor: c.hairline, marginVertical: space.lg }} />
            <WeekStrip activeDays={activeDays} colors={HERO.streak} />
          </Surface>
        </TourSpot>

        <ReminderPrompt />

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
                const q = daily.find((x) => x.id === id);
                if (q) tick(q);
                else toggle(id);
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
              {editToggle('daily', daily.length)}
            </View>
          }>
          {daily.length || editing === 'daily' ? (
            questList(daily, 'daily')
          ) : (
            <EmptyState
              icon={<Icon name="bolt" size={28} color={c.primary} />}
              color={alpha(c.primary, 0.14)}
              title="No daily quests yet"
              body="Daily quests are small habits you tick every day. Each one earns XP and keeps your streak alive."
              action={<Button label="Add a daily quest" variant="tonal" size="sm" icon="add" onPress={() => addQuest('daily')} />}
            />
          )}
        </Section>

        <TourSpot id="journal">
          <JournalCard />
        </TourSpot>

        <Section title="Weekly quests" action={weekly.length || editing === 'weekly' ? editToggle('weekly', weekly.length) : undefined}>
          {weekly.length || editing === 'weekly' ? (
            questList(weekly, 'weekly')
          ) : (
            <EmptyState
              icon={<Icon name="flag" size={28} color={c.tertiary} />}
              color={alpha(c.tertiary, 0.14)}
              title="No weekly quests"
              body="Bigger wins you clear once a week, like a long run or a money review."
              action={<Button label="Add a weekly quest" variant="tonal" size="sm" icon="add" onPress={() => addQuest('weekly')} />}
            />
          )}
        </Section>
      </TabScreen>
      <LevelUp level={pendingLevelUp} onClose={clearLevelUp} />
      <DayCleared visible={celebrate && pendingLevelUp === null} xp={xpToday} onClose={closeCelebrate} />
      <GuidedTour visible={!tourSeen && tourReady && pendingLevelUp === null} onDone={finishTour} scroll={tourScroll} />
    </>
  );
}
