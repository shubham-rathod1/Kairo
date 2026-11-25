import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { dayKey } from '@/lib/progress';
import { moodOf, sortedEntries, useJournal } from '@/store/journal';
import { alpha, radius, space, useTheme } from '@/theme';

/**
 * "Tonight's log" on the Quests screen: one tap to talk about the day. Once today has an entry it
 * shrinks to a single line with the mood and summary, so the quest list stays the main thing.
 */
export function JournalCard() {
  const c = useTheme();
  const entries = useJournal((s) => s.entries);
  const today = sortedEntries(entries).find((e) => e.day === dayKey());
  const evening = new Date().getHours() >= 17;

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
    <Surface tint={alpha(c.secondary, evening ? 0.14 : 0.08)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <View style={{ flex: 1, gap: space.xs }}>
          <AppText variant="title">{evening ? "Tonight's log" : "Today's log"}</AppText>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Talk for a minute about your day. Kairo sums it up and suggests what to try tomorrow.
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Record today's journal"
          onPress={() => router.push('/journal/new')}
          hitSlop={8}
          style={({ pressed }) => ({
            width: 56,
            height: 56,
            borderRadius: 28,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.secondary,
            opacity: pressed ? 0.85 : 1,
          })}>
          <Icon name="mic" size={28} color="#0A0A12" />
        </Pressable>
      </View>
    </Surface>
  );
}
