import { Stack, router, useLocalSearchParams } from 'expo-router';
import { FlatList, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { QuestEditRow } from '@/components/quest-row';
import { askRemoveQuest } from '@/lib/quest-actions';
import { addedCount, MAX_EXTRA_QUESTS, useGame, useToday } from '@/store/game';
import { space, useTheme } from '@/theme';

/**
 * Edit mode for a long quest list (from Edit on the Quests screen): every quest in one scrolling,
 * virtualised list with rename and remove, and Add quest at the end. Short lists edit in place.
 */
export default function QuestListEdit() {
  const c = useTheme();
  const { cadence: raw } = useLocalSearchParams<{ cadence?: string }>();
  const cadence = raw === 'weekly' ? 'weekly' : 'daily';
  const { quests } = useToday();
  const list = quests.filter((q) => q.cadence === cadence);
  const added = useGame((s) => addedCount(s.extraQuests));

  return (
    <>
      <Stack.Screen options={{ title: cadence === 'weekly' ? 'Weekly quests' : 'Daily quests' }} />
      <FlatList
        style={{ flex: 1, backgroundColor: c.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.sm }}
        data={list}
        keyExtractor={(q) => q.id}
        ListHeaderComponent={
          <AppText variant="bodySmall" color="onSurfaceVariant" style={{ paddingHorizontal: space.xs, paddingBottom: space.sm }}>
            {list.length} quest{list.length === 1 ? '' : 's'} · {added} of {MAX_EXTRA_QUESTS} added by you. Renaming keeps XP, streak and alarm.
          </AppText>
        }
        renderItem={({ item }) => <QuestEditRow quest={item} onRename={() => router.push({ pathname: '/quest-edit', params: { id: item.id } })} onRemove={() => askRemoveQuest(item)} />}
        ListEmptyComponent={
          <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center', paddingVertical: space.xl }}>
            No {cadence} quests right now.
          </AppText>
        }
        ListFooterComponent={
          <View style={{ paddingTop: space.sm }}>
            <Button label="Add quest" variant="text" size="sm" icon="add" onPress={() => router.push({ pathname: '/quest-edit', params: { cadence } })} />
          </View>
        }
      />
    </>
  );
}
