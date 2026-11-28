import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Avatar } from '@/components/avatar';
import { WeekStrip } from '@/components/bits';
import { JournalCard } from '@/components/journal-card';
import { LevelStrip } from '@/components/level-strip';
import { LevelUp } from '@/components/level-up';
import { NextMoveCard } from '@/components/next-move-card';
import { ProgressRing } from '@/components/progress-ring';
import { QuestRow } from '@/components/quest-row';
import { ReminderPrompt } from '@/components/reminder-prompt';
import { Section, Surface } from '@/components/section';
import { TabScreen } from '@/components/screen';
import { UpdateBanner } from '@/components/update-banner';
import { nextMove } from '@/lib/next-move';
import { dayKey, levelFromXp, tierForLevel } from '@/lib/progress';
import { loggerFor } from '@/lib/quests';
import { periodKey, streak, useGame, useToday } from '@/store/game';
import { useJournal } from '@/store/journal';
import { TIER_COLORS, space, useTheme } from '@/theme';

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
  const openerFor = (q: (typeof quests)[number]) => {
    const route = loggerFor(q);
    return route ? () => router.push({ pathname: route, params: { from: 'quests' } }) : undefined;
  };
  const move = nextMove({
    hour: new Date().getHours(),
    training,
    workedOutToday,
    journaledToday,
    daily: daily.map((q) => ({ id: q.id, title: q.title, xp: q.xp, done: isDone(q.id, periodKey(q)), logger: loggerFor(q) })),
  });
  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <>
      <TabScreen
        eyebrow={date}
        title={`${greeting()}${name ? `, ${name.split(' ')[0]}` : ''}`}
        glow={colors[0]}
        accessory={
          <Pressable accessibilityRole="button" accessibilityLabel="Open status" onPress={() => router.navigate('/status')} hitSlop={8}>
            <Avatar name={name} colors={colors} />
          </Pressable>
        }>
        <UpdateBanner />

        <LevelStrip totalXp={totalXp} streak={streak(activeDays)} />

        <NextMoveCard
          move={move}
          onMarkDone={(id) => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            toggle(id);
          }}
        />

        <Surface>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <ProgressRing progress={daily.length ? cleared / daily.length : 0} size={44} stroke={5} colors={[c.success, c.secondary]}>
              <AppText variant="number" style={{ fontSize: 13, lineHeight: 16 }}>
                {cleared}/{daily.length}
              </AppText>
            </ProgressRing>
            <View style={{ flex: 1, gap: space.xxs }}>
              <AppText variant="titleSmall">{allClear ? 'Day cleared' : 'Today'}</AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                {allClear ? `+${xpToday} XP earned today` : `+${xpToday} XP earned · ${xpLeft} XP left`}
              </AppText>
            </View>
          </View>
          <View style={{ height: 1, backgroundColor: c.hairline, marginVertical: space.md }} />
          <WeekStrip activeDays={activeDays} colors={[c.tertiary, '#FF7A3D']} />
        </Surface>

        <ReminderPrompt />

        <JournalCard />

        <Section
          title="Daily quests"
          action={
            <AppText variant="labelSmall" color={allClear ? 'success' : 'onSurfaceVariant'}>
              {cleared} of {daily.length}
            </AppText>
          }>
          <View style={{ gap: space.sm }}>
            {daily.map((q) => (
              <QuestRow key={q.id} quest={q} done={isDone(q.id, periodKey(q))} onToggle={() => toggle(q.id)} onOpen={openerFor(q)} />
            ))}
          </View>
        </Section>

        {weekly.length ? (
          <Section title="Weekly quests">
            <View style={{ gap: space.sm }}>
              {weekly.map((q) => (
                <QuestRow key={q.id} quest={q} done={isDone(q.id, periodKey(q))} onToggle={() => toggle(q.id)} onOpen={openerFor(q)} />
              ))}
            </View>
          </Section>
        ) : null}
      </TabScreen>
      <LevelUp level={pendingLevelUp} onClose={clearLevelUp} />
    </>
  );
}
