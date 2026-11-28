import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, SectionList, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Section, Surface } from '@/components/section';
import { dayKey } from '@/lib/progress';
import { moodOf, sortedEntries, useJournal, type JournalEntry } from '@/store/journal';
import { alpha, radius, space, useTheme } from '@/theme';

/** The journal as a notebook: one page per day, newest first, every entry in full. */
export default function JournalNotebook() {
  const c = useTheme();
  const entries = useJournal((s) => s.entries);
  const refresh = useJournal((s) => s.refresh);
  const list = useMemo(() => sortedEntries(entries), [entries]);
  const days = useMemo(() => {
    const by = new Map<string, JournalEntry[]>();
    for (const e of list) by.set(e.day, [...(by.get(e.day) ?? []), e]);
    // Oldest first within a day, like writing down a page.
    return [...by.entries()].map(([day, data]) => ({ day, data: [...data].sort((a, b) => a.createdAt - b.createdAt) }));
  }, [list]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <SectionList
      style={{ backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl }}
      sections={days}
      keyExtractor={(e) => e.id}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={
        <View style={{ gap: space.xl, marginBottom: space.lg }}>
          <MoodStrip entries={list} />
          <HowItWorks />
          <Button label="Write or speak today's page" icon="mic" onPress={() => router.push('/journal/new')} />
        </View>
      }
      ListEmptyComponent={
        <AppText color="onSurfaceVariant" style={{ textAlign: 'center', marginTop: space.xl }}>
          Your notebook is empty. Talk or type about your day; each day gets its own page, read back by Kairo’s AI.
        </AppText>
      }
      renderSectionHeader={({ section }) => <DayHeader day={section.day} count={section.data.length} />}
      renderItem={({ item, index }) => <EntryPage entry={item} first={index === 0} />}
      renderSectionFooter={() => <View style={{ height: space.lg }} />}
    />
  );
}

const STEPS: { icon: 'mic' | 'spark' | 'flag'; text: string }[] = [
  { icon: 'mic', text: 'Speak or type about your day. Your voice turns into text on your phone.' },
  { icon: 'spark', text: "Kairo’s AI reads the page and writes a short summary, your mood, what went well and what was hard." },
  { icon: 'flag', text: 'You get one thing to try tomorrow and quest ideas you can add with a tap.' },
];

/** What the AI journal does, in three honest lines. */
function HowItWorks() {
  const c = useTheme();
  return (
    <Surface tint={alpha(c.secondary, 0.08)}>
      <View style={{ gap: space.md }}>
        <AppText variant="titleSmall">Your AI journal</AppText>
        {STEPS.map((s) => (
          <View key={s.icon} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
            <Icon name={s.icon} size={18} color={c.secondary} />
            <AppText variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1 }}>
              {s.text}
            </AppText>
          </View>
        ))}
      </View>
    </Surface>
  );
}

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

function DayHeader({ day, count }: { day: string; count: number }) {
  const today = dayKey();
  const yesterday = yesterdayKey();
  const label = new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: space.xs, paddingBottom: space.sm }}>
      <AppText variant="titleSmall">{day === today ? `Today · ${label}` : day === yesterday ? `Yesterday · ${label}` : label}</AppText>
      {count > 1 ? (
        <AppText variant="labelSmall" color="onSurfaceVariant">
          {count} entries
        </AppText>
      ) : null}
    </View>
  );
}

/** One entry on the day's page: the time, the mood, and the words as written. */
function EntryPage({ entry, first }: { entry: JournalEntry; first: boolean }) {
  const c = useTheme();
  const mood = moodOf(entry.insight?.mood ?? entry.mood);
  const time = new Date(entry.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Entry at ${time}`}
      onPress={() => router.push({ pathname: '/journal/[id]', params: { id: entry.id } })}
      android_ripple={{ color: c.ripple }}
      style={{ borderRadius: radius.lg, overflow: 'hidden', marginTop: first ? 0 : space.sm }}>
      <Surface>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ width: 4, borderRadius: 2, backgroundColor: mood?.color ?? c.hairline }} />
          <View style={{ flex: 1, gap: space.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name={entry.source === 'voice' ? 'mic' : 'edit'} size={14} color={c.onSurfaceVariant} />
              <AppText variant="labelSmall" color="onSurfaceVariant">
                {time}
                {mood ? ` · ${mood.label}` : ''}
                {entry.pending ? ' · not synced' : ''}
              </AppText>
            </View>
            <AppText numberOfLines={8} style={{ lineHeight: 24 }}>
              {entry.text}
            </AppText>
          </View>
        </View>
      </Surface>
    </Pressable>
  );
}

function MoodStrip({ entries }: { entries: JournalEntry[] }) {
  const c = useTheme();
  const byDay = new Map<string, number>();
  for (const e of entries) {
    const m = e.insight?.mood ?? e.mood;
    if (m && !byDay.has(e.day)) byDay.set(e.day, m);
  }
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    return dayKey(d);
  });
  const scored = days.map((d) => byDay.get(d)).filter((m): m is number => m != null);
  if (!scored.length) return null;
  const avg = scored.reduce((a, b) => a + b, 0) / scored.length;
  return (
    <Section title="Last 14 days">
      <Surface>
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 64 }} accessibilityLabel={`Average mood ${moodOf(Math.round(avg))?.label}`}>
            {days.map((d) => {
              const m = byDay.get(d);
              const mood = moodOf(m);
              return <View key={d} style={{ flex: 1, height: m ? 12 + m * 10 : 6, borderRadius: radius.xs, backgroundColor: mood?.color ?? c.surfaceContainerHigh }} />;
            })}
          </View>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Average mood: {moodOf(Math.round(avg))?.label} across {scored.length} logged day{scored.length > 1 ? 's' : ''}.
          </AppText>
        </View>
      </Surface>
    </Section>
  );
}
