import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { LevelUp } from '@/components/level-up';
import { QuestRow } from '@/components/quest-row';
import { ReminderPrompt } from '@/components/reminder-prompt';
import { Section, Surface } from '@/components/section';
import { StatusCard } from '@/components/status-card';
import { periodKey, streak, useGame } from '@/store/game';
import { space } from '@/theme';

export default function QuestsScreen() {
  const profile = useGame((s) => s.profile);
  const quests = useGame((s) => s.quests);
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

  return (
    <>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl, paddingBottom: space.xxxl }}>
        <StatusCard name={profile?.name ?? ''} totalXp={totalXp} streak={streak(activeDays)} />
        <ReminderPrompt />

        <Section
          title="Daily quests"
          action={
            <AppText variant="label" color={cleared === daily.length && daily.length ? 'success' : 'onSurfaceVariant'}>
              {cleared}/{daily.length} cleared
            </AppText>
          }>
          <Surface padded={false}>
            {daily.map((q, i) => (
              <QuestRow key={q.id} quest={q} done={isDone(q.id, periodKey(q))} onToggle={() => toggle(q.id)} divider={i > 0} />
            ))}
          </Surface>
          {cleared === daily.length && daily.length > 0 ? (
            <View style={{ paddingHorizontal: space.xs }}>
              <AppText variant="bodySmall" color="success">
                All daily quests cleared. Come back tomorrow to keep the streak.
              </AppText>
            </View>
          ) : null}
        </Section>

        {weekly.length ? (
          <Section title="This week">
            <Surface padded={false}>
              {weekly.map((q, i) => (
                <QuestRow key={q.id} quest={q} done={isDone(q.id, periodKey(q))} onToggle={() => toggle(q.id)} divider={i > 0} />
              ))}
            </Surface>
          </Section>
        ) : null}
      </ScrollView>
      <LevelUp level={pendingLevelUp} onClose={clearLevelUp} />
    </>
  );
}
