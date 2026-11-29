import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile, Pill } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Section, Surface } from '@/components/section';
import { confirm } from '@/lib/confirm';
import { STAT_META } from '@/lib/progress';
import { addedCount, MAX_EXTRA_QUESTS, useGame } from '@/store/game';
import { canRetry, moodOf, noInsightText, useJournal, type Insight } from '@/store/journal';
import { STAT_COLORS, alpha, space, useTheme } from '@/theme';

export default function EntryScreen() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useJournal((s) => (id ? s.entries[id] : undefined));
  const usage = useJournal((s) => s.usage);
  const retryInsight = useJournal((s) => s.retryInsight);
  const remove = useJournal((s) => s.remove);
  const [retrying, setRetrying] = useState(false);

  if (!entry) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: c.background }}>
        <AppText color="onSurfaceVariant">This entry was deleted.</AppText>
      </View>
    );
  }

  const insight = entry.insight;
  const date = new Date(`${entry.day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: space.lg, gap: space.xl, paddingBottom: space.xxxl }}>
      <View style={{ gap: space.xs, paddingHorizontal: space.xs }}>
        <AppText variant="labelSmall" color="onSurfaceVariant">
          {date}
        </AppText>
        <AppText variant="headline">{insight?.source === 'ai' ? 'Your day, read back' : 'Your entry'}</AppText>
      </View>

      {insight?.source === 'support' ? (
        <SupportCard />
      ) : insight?.source === 'ai' ? (
        <InsightView insight={insight} />
      ) : (
        <Surface>
          <View style={{ gap: space.md }}>
            <AppText color="onSurfaceVariant">{noInsightText(insight, usage, entry.pending)}</AppText>
            {insight?.reason === 'subscription' ? <Button label="See Kairo Pro" size="sm" icon="spark" onPress={() => router.push('/pro')} /> : null}
            {canRetry(insight, entry.pending) ? (
              <Button
                label="Try again"
                variant="tonal"
                size="sm"
                icon="refresh"
                loading={retrying}
                onPress={async () => {
                  setRetrying(true);
                  await retryInsight(entry.id);
                  setRetrying(false);
                }}
              />
            ) : null}
          </View>
        </Surface>
      )}

      <Section title={entry.source === 'voice' ? 'What you said' : 'What you wrote'}>
        <Surface>
          <AppText>{entry.text}</AppText>
        </Surface>
      </Section>

      <Button label="Edit entry" variant="tonal" icon="edit" onPress={() => router.push({ pathname: '/journal/new', params: { id: entry.id } })} />

      <Button
        label="Delete entry"
        variant="text"
        icon="delete"
        onPress={() =>
          confirm('Delete this entry?', 'It is removed from your phone and from Kairo’s servers.', 'Delete', () => {
            remove(entry.id);
            router.back();
          })
        }
      />
    </ScrollView>
  );
}

function InsightView({ insight }: { insight: Insight }) {
  const c = useTheme();
  const mood = moodOf(insight.mood);
  return (
    <View style={{ gap: space.xl }}>
      <Surface tint={alpha(mood?.color ?? c.secondary, 0.14)}>
        <View style={{ gap: space.md }}>
          {mood ? <Pill label={`Mood · ${mood.label}`} color={mood.color} /> : null}
          <AppText variant="title">{insight.summary}</AppText>
          {insight.tags?.length ? (
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {insight.tags.join(' · ')}
            </AppText>
          ) : null}
        </View>
      </Surface>

      {insight.wins?.length || insight.struggles?.length ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <ListCard title="Went well" items={insight.wins ?? []} color={c.success} />
          <ListCard title="Was hard" items={insight.struggles ?? []} color={c.tertiary} />
        </View>
      ) : null}

      {insight.nudge ? (
        <Section title="Try tomorrow">
          <Surface>
            <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
              <IconTile icon="spark" color={c.primary} size={36} />
              <AppText style={{ flex: 1 }}>{insight.nudge}</AppText>
            </View>
          </Surface>
        </Section>
      ) : null}

      {insight.quests?.length ? <QuestIdeas quests={insight.quests} /> : null}
    </View>
  );
}

function ListCard({ title, items, color }: { title: string; items: string[]; color: string }) {
  if (!items.length) return null;
  return (
    <View style={{ flex: 1 }}>
      <Surface tint={alpha(color, 0.1)} style={{ flex: 1 }}>
        <View style={{ gap: space.sm }}>
          <AppText variant="labelSmall" style={{ color }}>
            {title}
          </AppText>
          {items.map((t) => (
            <AppText key={t} variant="bodySmall">
              {t}
            </AppText>
          ))}
        </View>
      </Surface>
    </View>
  );
}

/** Suggested quests are only suggestions: nothing joins the plan without a tap. */
function QuestIdeas({ quests }: { quests: NonNullable<Insight['quests']> }) {
  const c = useTheme();
  const all = useGame((s) => s.quests);
  const addQuest = useGame((s) => s.addQuest);
  const full = useGame((s) => addedCount(s.extraQuests) >= MAX_EXTRA_QUESTS);
  const has = (title: string) => all.some((q) => q.title.trim().toLowerCase() === title.trim().toLowerCase());
  return (
    <Section title="Quest ideas">
      <Surface padded={false}>
        {quests.map((q, i) => {
          const color = STAT_COLORS[q.stat];
          const added = has(q.title);
          return (
            <View key={q.title} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
              <IconTile icon={STAT_META[q.stat].icon} color={color} size={36} />
              <View style={{ flex: 1, gap: space.xxs }}>
                <AppText variant="titleSmall">{q.title}</AppText>
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  Daily · +{q.xp} XP {STAT_META[q.stat].label}
                </AppText>
              </View>
              {added ? (
                <Icon name="checkCircle" size={24} color={c.success} />
              ) : full ? null : (
                <Button label="Add" size="sm" variant="tonal" icon="add" onPress={() => addQuest(q)} />
              )}
            </View>
          );
        })}
      </Surface>
      {full ? (
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ paddingHorizontal: space.xs }}>
          You have {MAX_EXTRA_QUESTS} added quests, the most there can be. Remove one on the Quests screen (Edit) to add an idea.
        </AppText>
      ) : null}
    </Section>
  );
}

/** Shown instead of any coaching when an entry mentions self-harm or crisis. Fixed text, never model text. */
function SupportCard() {
  const c = useTheme();
  return (
    <Surface tint={alpha(c.secondary, 0.16)}>
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <IconTile icon="support" color={c.secondary} size={40} />
          <AppText variant="title" style={{ flex: 1 }}>
            You don’t have to carry this alone
          </AppText>
        </View>
        <AppText>
          It sounds like today was really heavy. Talking to someone can help, right now. Tele-MANAS is free, confidential and open 24 hours, in English, Hindi and other languages.
        </AppText>
        <Button label="Call Tele-MANAS 14416" icon="call" onPress={() => Linking.openURL('tel:14416')} />
        <AppText variant="bodySmall" color="onSurfaceVariant">
          If you are in danger right now, call 112. Outside India, call your local emergency number. Your entry is saved privately.
        </AppText>
      </View>
    </Surface>
  );
}
