import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { useBilling } from '@/lib/billing';
import { moodOf, sortedEntries, useJournal } from '@/store/journal';
import { radius, space, useTheme } from '@/theme';
import { useDayKey } from '@/lib/use-day';

/**
 * "Tonight's log" on the Quests screen: one tap to talk about the day. Once today has an entry it
 * shrinks to a single line with the mood and summary, so the quest list stays the main thing.
 */
export function JournalCard() {
  const c = useTheme();
  const entries = useJournal((s) => s.entries);
  const day = useDayKey();
  const today = sortedEntries(entries).find((e) => e.day === day);
  const evening = new Date().getHours() >= 17;
  const free = useBilling((s) => s.access?.tier === 'free');

  if (today) {
    const mood = moodOf(today.insight?.mood ?? today.mood);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open today's journal entry"
        onPress={() => router.push({ pathname: '/journal/[id]', params: { id: today.id } })}
        android_ripple={{ color: c.ripple }}
        style={{ borderRadius: radius.xl, overflow: 'hidden' }}>
        <Surface padded={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingHorizontal: space.lg }}>
            <IconTile icon="book" color={mood?.color ?? c.secondary} size={36} />
            <View style={{ flex: 1, gap: space.xxs }}>
              <AppText variant="titleSmall">{mood ? `Logged today · ${mood.label}` : 'Logged today'}</AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                {today.insight?.summary ?? today.text}
              </AppText>
            </View>
            <Icon name="chevron" size={22} color={c.outline} />
          </View>
        </Surface>
      </Pressable>
    );
  }

  return (
    <Surface>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <View style={{ flex: 1, gap: space.xs }}>
          <AppText variant="section" style={{ fontSize: 18, lineHeight: 24 }}>
            {evening ? "Tonight's log" : "Today's log"}
          </AppText>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {free ? 'Speak or type about your day.' : 'Speak or type about your day. Kairo reads it back to you.'}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Record today's journal"
          onPress={() => router.push('/journal/new')}
          hitSlop={8}
          style={({ pressed }) => ({
            width: 52,
            height: 52,
            borderRadius: 26,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.primaryContainer,
            opacity: pressed ? 0.85 : 1,
          })}>
          <Icon name="mic" size={26} color={c.primary} />
        </Pressable>
      </View>
    </Surface>
  );
}
