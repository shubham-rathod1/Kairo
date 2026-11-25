import { router } from 'expo-router';
import { useEffect } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Section, Surface } from '@/components/section';
import { dayKey } from '@/lib/progress';
import { moodOf, sortedEntries, useJournal, type JournalEntry } from '@/store/journal';
import { radius, space, useTheme } from '@/theme';

/** Journal history: a 14-day mood strip, then every entry newest first. */
export default function JournalHistory() {
  const c = useTheme();
  const entries = useJournal((s) => s.entries);
  const refresh = useJournal((s) => s.refresh);
  const list = sortedEntries(entries);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, gap: space.sm, paddingBottom: space.xxxl }}
      data={list}
      keyExtractor={(e) => e.id}
      ListHeaderComponent={
        <View style={{ gap: space.xl, marginBottom: space.md }}>
          <MoodStrip entries={list} />
          <Button label="New entry" icon="mic" onPress={() => router.push('/journal/new')} />
        </View>
      }
      ListEmptyComponent={
        <AppText color="onSurfaceVariant" style={{ textAlign: 'center', marginTop: space.xl }}>
          No entries yet. Your first one takes a minute.
        </AppText>
      }
      renderItem={({ item }) => <EntryRow entry={item} />}
    />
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
  const avg = scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : null;
  return (
    <Section title="Last 14 days">
      <Surface>
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 64 }} accessibilityLabel={avg ? `Average mood ${moodOf(Math.round(avg))?.label}` : 'No mood data yet'}>
            {days.map((d) => {
              const m = byDay.get(d);
              const mood = moodOf(m);
              return <View key={d} style={{ flex: 1, height: m ? 12 + m * 10 : 6, borderRadius: radius.xs, backgroundColor: mood?.color ?? c.surfaceContainerHigh }} />;
            })}
          </View>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {avg ? `Average mood: ${moodOf(Math.round(avg))?.label} across ${scored.length} logged day${scored.length > 1 ? 's' : ''}.` : 'Mood shows up here once Kairo reads a few entries.'}
          </AppText>
        </View>
      </Surface>
    </Section>
  );
}

function EntryRow({ entry }: { entry: JournalEntry }) {
  const c = useTheme();
  const mood = moodOf(entry.insight?.mood ?? entry.mood);
  const date = new Date(`${entry.day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/journal/[id]', params: { id: entry.id } })}
      android_ripple={{ color: c.ripple }}
      style={{ borderRadius: radius.lg, overflow: 'hidden' }}>
      <Surface>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ width: 4, borderRadius: 2, backgroundColor: mood?.color ?? c.hairline }} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              {date}
              {mood ? ` · ${mood.label}` : ''}
              {entry.pending ? ' · not synced' : ''}
            </AppText>
            <AppText numberOfLines={2}>{entry.insight?.source === 'ai' ? entry.insight.summary : entry.text}</AppText>
          </View>
        </View>
      </Surface>
    </Pressable>
  );
}
