import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, LayoutAnimation, Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChatIconButton } from '@/components/chat-button';
import { DayCleared } from '@/components/celebration';
import { DailyReportCard } from '@/components/daily-report';
import { Icon } from '@/components/icon';
import { JournalCard } from '@/components/journal-card';
import { LevelUp } from '@/components/level-up';
import { Button } from '@/components/button';
import { FoldRow, ShowAll } from '@/components/fold';
import { AddQuestRow, QuestEditRow, QuestRow } from '@/components/quest-row';
import { SortableList } from '@/components/sortable-list';
import { ReminderPrompt } from '@/components/reminder-prompt';
import { TrialNotice } from '@/components/notices';
import { EmptyState, Section } from '@/components/section';
import { TabScreen } from '@/components/screen';
import { StatusCard } from '@/components/status-card';
import { GuidedTour, TourSpot } from '@/components/tour';
import { UpdateBanner } from '@/components/update-banner';
import { GROUP_OVER, OPEN_CAP, SHORT_LIST, groupBy, questLayout } from '@/lib/list-view';
import { nextMove } from '@/lib/next-move';
import { STAT_META, levelFromXp, tierForLevel } from '@/lib/progress';
import { clock } from '@/lib/quest-alarms';
import { askRemoveQuest } from '@/lib/quest-actions';
import { loggerFor } from '@/lib/quests';
import { periodKey, streak, useGame, useToday, type ActiveQuest } from '@/store/game';
import { useGuide } from '@/store/guide';
import { useJournal } from '@/store/journal';
import { useQuestAlarms } from '@/store/quest-alarms';
import { STAT_COLORS, TIER_COLORS, alpha, space, useTheme } from '@/theme';
import { useDayKey } from '@/lib/use-day';

/** How long a just-ticked quest stays in the list (its check and "+XP" float run ~900 ms) before it moves to Done. */
const QUEST_SETTLE_MS = 1000;

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function QuestsScreen() {
  const c = useTheme();
  const profile = useGame((s) => s.profile);
  const { quests, training, workedOutToday } = useToday();
  const today = useDayKey();
  const journaledToday = useJournal((s) => Object.values(s.entries).some((e) => e.day === today));
  const done = useGame((s) => s.done);
  const totalXp = useGame((s) => s.totalXp);
  const activeDays = useGame((s) => s.activeDays);
  const toggle = useGame((s) => s.toggleQuest);
  const reorder = useGame((s) => s.reorderQuests);
  const pendingLevelUp = useGame((s) => s.pendingLevelUp);
  const clearLevelUp = useGame((s) => s.clearLevelUp);

  const isDone = (id: string, key: string) => (done[key] ?? []).includes(id);
  const daily = quests.filter((q) => q.cadence === 'daily');
  const weekly = quests.filter((q) => q.cadence === 'weekly');
  const cleared = daily.filter((q) => isDone(q.id, periodKey(q))).length;
  const xpToday = daily.filter((q) => isDone(q.id, periodKey(q))).reduce((n, q) => n + q.xp, 0);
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
    return a?.on ? clock(a.minutes) : undefined;
  };
  const openerFor = (q: (typeof quests)[number]) => {
    const route = loggerFor(q);
    return route ? () => router.push({ pathname: route, params: { from: 'quests' } }) : undefined;
  };
  // Edit mode per section: rename / remove on each row, "Add quest" at the end. Ticking is off meanwhile.
  const [editing, setEditing] = useState<'daily' | 'weekly' | null>(null);
  const editQuest = (q: ActiveQuest) => router.push({ pathname: '/quest-edit', params: { id: q.id } });
  const addQuest = (cadence: 'daily' | 'weekly') => router.push({ pathname: '/quest-edit', params: { cadence } });
  // Long-press menu. Android dialogs hold three buttons, so Cancel is a tap outside there.
  const questMenu = (q: ActiveQuest) => {
    if (process.env.EXPO_OS === 'web') return editQuest(q);
    const options = [
      { text: 'Edit, time and alert', onPress: () => editQuest(q) },
      { text: 'Remove', style: 'destructive' as const, onPress: () => askRemoveQuest(q) },
    ];
    Alert.alert(q.title, undefined, process.env.EXPO_OS === 'ios' ? [...options, { text: 'Cancel', style: 'cancel' }] : options, { cancelable: true });
  };
  // Open quests make the list; done ones always sit in the folded "n done" group under it, never
  // crossed out in the list. A quest just ticked stays in place for its check and "+XP" animation, then
  // slides into the done group.
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set());
  const settleTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const timers = settleTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);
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
  // A new day starts clean: nothing held in place from yesterday's taps.
  const [shownDay, setShownDay] = useState(today);
  if (shownDay !== today) {
    setShownDay(today);
    setKept(new Set());
    setDoneOpen({ daily: false, weekly: false });
  }
  const tick = (q: ActiveQuest) => {
    const timers = settleTimers.current;
    const pending = timers.get(q.id);
    if (pending) clearTimeout(pending);
    timers.delete(q.id);
    if (!isDone(q.id, periodKey(q))) {
      setKept((k) => new Set(k).add(q.id));
      timers.set(
        q.id,
        setTimeout(() => {
          timers.delete(q.id);
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setKept((k) => {
            const next = new Set(k);
            next.delete(q.id);
            return next;
          });
        }, QUEST_SETTLE_MS),
      );
    } else {
      // Unticked (from the done group or straight after a tick): back into the list at once.
      setKept((k) => {
        const next = new Set(k);
        next.delete(q.id);
        return next;
      });
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    toggle(q.id);
  };
  // A small pill so it reads as an action: gold "✎ Edit", then an ink "Done" while editing.
  const editToggle = (section: 'daily' | 'weekly', count: number) => {
    const on = editing === section;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={on ? 'Done editing' : `Edit ${section === 'daily' ? 'daily' : 'weekly'} quests`}
        onPress={() => (!on && count > GROUP_OVER ? router.push({ pathname: '/quest-list', params: { cadence: section } }) : setEditing(on ? null : section))}
        hitSlop={8}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: space.md, borderRadius: 16, backgroundColor: on ? c.primary : c.accentSoft, opacity: pressed ? 0.75 : 1 })}>
        {on ? null : <Icon name="edit" size={14} color={c.accentText} />}
        <AppText variant="label" style={{ color: on ? c.onPrimary : c.accentText, fontWeight: '600' }}>
          {on ? 'Done' : 'Edit'}
        </AppText>
      </Pressable>
    );
  };
  const addRow = (section: 'daily' | 'weekly') => <AddQuestRow label={section === 'daily' ? 'Add a daily quest' : 'Add a weekly quest'} onPress={() => addQuest(section)} />;
  const row = (q: ActiveQuest) => <QuestRow key={q.id} quest={q} done={isDone(q.id, periodKey(q))} onToggle={() => tick(q)} onOpen={openerFor(q)} onAlarm={() => questMenu(q)} alarm={alarmOf(q.id)} />;
  const questList = (list: ActiveQuest[], section: 'daily' | 'weekly') => {
    if (editing === section) {
      return (
        <View style={{ gap: space.sm }}>
          <SortableList items={list} keyOf={(q) => q.id} onReorder={reorder} renderItem={(q, handle) => <QuestEditRow quest={q} handle={handle} onRename={() => editQuest(q)} onRemove={() => askRemoveQuest(q)} />} />
          {addRow(section)}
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
              label="done"
              count={view.done.length}
              open={doneOpen[section]}
              onToggle={() => setDoneOpen((d) => ({ ...d, [section]: !d[section] }))}
            />
            {doneOpen[section] ? view.done.map(row) : null}
          </>
        ) : null}
        {addRow(section)}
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
          <TourSpot id="chat">
            <ChatIconButton />
          </TourSpot>
        }>
        <UpdateBanner />

        <TourSpot id="level">
          <StatusCard totalXp={totalXp} streak={streak(activeDays)} activeDays={activeDays} />
        </TourSpot>

        <ReminderPrompt />

        <TrialNotice />

        {/* After 8 PM the day's report has its own calm slot. */}
        {eveningReport ? <DailyReportCard /> : null}

        <TourSpot id="today">
        <Section
          title={allClear ? 'Day cleared' : 'Today'}
          action={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
              {editing === 'daily' || !daily.length ? null : (
                <AppText variant="bodySmall" color={allClear ? 'success' : 'onSurfaceVariant'}>
                  {cleared} of {daily.length} ·{' '}
                  <AppText variant="bodySmall" style={{ color: c.tertiary, fontWeight: '700' }}>
                    +{xpToday} XP
                  </AppText>
                </AppText>
              )}
              {editToggle('daily', daily.length)}
            </View>
          }>
          {daily.length && editing !== 'daily' ? (
            <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel={`${cleared} of ${daily.length} daily quests done`}>
              {daily.map((q, i) => (
                <View key={q.id} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < cleared ? c.accent : c.surfaceContainerHighest }} />
              ))}
            </View>
          ) : null}
          {daily.length || editing === 'daily' ? (
            questList(daily, 'daily')
          ) : (
            <EmptyState
              icon={<Icon name="bolt" size={28} color={c.accentText} />}
              color={c.accentSoft}
              title="No daily quests yet"
              body="Daily quests are small habits you tick every day. Each one earns XP and keeps your streak alive."
              action={<Button label="Add a daily quest" variant="tonal" size="sm" icon="add" onPress={() => addQuest('daily')} />}
            />
          )}
        </Section>
        </TourSpot>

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
