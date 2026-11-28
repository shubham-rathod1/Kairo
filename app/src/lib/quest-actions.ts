import { Alert } from 'react-native';

import type { Quest } from '@/lib/plan/types';
import { rescheduleReminders } from '@/lib/reminders';
import { isOneOffQuest, useGame, type ActiveQuest, type EditScope } from '@/store/game';
import { useQuestAlarms } from '@/store/quest-alarms';

/** "Just today" / "Every day from now" (this week / every week for a weekly quest). */
export const scopeOptions = (cadence: Quest['cadence']): { value: EditScope; label: string }[] =>
  cadence === 'weekly'
    ? [
        { value: 'always', label: 'Every week' },
        { value: 'period', label: 'This week' },
      ]
    : [
        { value: 'always', label: 'Every day' },
        { value: 'period', label: 'Just today' },
      ];

/** Remove a quest, for this period or for good. Earned XP stays; an alarm on it goes when it is removed for good. */
export function removeQuest(id: string, scope: EditScope) {
  useGame.getState().hideQuest(id, scope);
  if (scope === 'always' || isOneOffQuest(id)) useQuestAlarms.getState().remove(id);
  void rescheduleReminders();
}

/** Ask how long a removal lasts, then remove. A one-off quest just goes. */
export function askRemoveQuest(q: ActiveQuest) {
  const weekly = q.cadence === 'weekly';
  const note = 'XP you already earned stays.';
  if (isOneOffQuest(q.id) || process.env.EXPO_OS === 'web') {
    if (process.env.EXPO_OS !== 'web' || globalThis.confirm?.(`Remove “${q.title}”?\n\n${note}`)) removeQuest(q.id, isOneOffQuest(q.id) ? 'period' : 'always');
    return;
  }
  Alert.alert(`Remove “${q.title}”?`, note, [
    { text: 'Cancel', style: 'cancel' },
    { text: weekly ? 'This week' : 'Just today', onPress: () => removeQuest(q.id, 'period') },
    { text: weekly ? 'Every week' : 'Every day', style: 'destructive', onPress: () => removeQuest(q.id, 'always') },
  ]);
}
