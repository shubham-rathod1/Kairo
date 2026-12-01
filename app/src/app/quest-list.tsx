import { Stack, router, useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';

import { AppText } from '@/components/app-text';
import { AddQuestRow, QuestEditRow } from '@/components/quest-row';
import { SortableList } from '@/components/sortable-list';
import { askRemoveQuest } from '@/lib/quest-actions';
import { addedCount, MAX_EXTRA_QUESTS, useGame, useToday } from '@/store/game';
import { space, useTheme } from '@/theme';

/**
 * Edit mode for a long quest list (from Edit on the Quests screen): every quest with edit and remove,
 * a grip to drag it up or down, and Add quest at the end. Short lists edit in place.
 */
export default function QuestListEdit() {
  const c = useTheme();
  const { cadence: raw } = useLocalSearchParams<{ cadence?: string }>();
  const cadence = raw === 'weekly' ? 'weekly' : 'daily';
  const { quests } = useToday();
  const list = quests.filter((q) => q.cadence === cadence);
  const added = useGame((s) => addedCount(s.extraQuests));
  const reorder = useGame((s) => s.reorderQuests);

  return (
    <>
      <Stack.Screen options={{ title: cadence === 'weekly' ? 'Weekly Quests' : 'Daily Quests' }} />
      <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.sm }}>
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ paddingHorizontal: space.xs, paddingBottom: space.sm }}>
          {list.length} quest{list.length === 1 ? '' : 's'} · {added} of {MAX_EXTRA_QUESTS} added by you. Drag the grip to reorder. Editing keeps XP, streak and time.
        </AppText>
        {list.length ? (
          <SortableList
            items={list}
            keyOf={(q) => q.id}
            onReorder={reorder}
            renderItem={(q, handle) => <QuestEditRow quest={q} handle={handle} onRename={() => router.push({ pathname: '/quest-edit', params: { id: q.id } })} onRemove={() => askRemoveQuest(q)} />}
          />
        ) : (
          <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center', paddingVertical: space.xl }}>
            No {cadence} quests right now.
          </AppText>
        )}
        <AddQuestRow onPress={() => router.push({ pathname: '/quest-edit', params: { cadence } })} />
      </ScrollView>
    </>
  );
}
