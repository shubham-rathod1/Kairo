import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { requestReminderPermission, rescheduleReminders } from '@/lib/reminders';
import { useReminders } from '@/store/reminders';
import { radius, space, useTheme } from '@/theme';

/** One-time card on Quests asking to turn on reminders. Hidden once enabled or dismissed. */
export function ReminderPrompt() {
  const c = useTheme();
  const enabled = useReminders((s) => s.enabled);
  const dismissed = useReminders((s) => s.promptDismissed);
  const setEnabled = useReminders((s) => s.setEnabled);
  const dismiss = useReminders((s) => s.dismissPrompt);
  if (enabled || dismissed) return null;

  return (
    <View style={{ backgroundColor: c.secondaryContainer, borderRadius: radius.lg, padding: space.lg, gap: space.md }}>
      <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
        <Icon name="schedule" size={22} color={c.onSecondaryContainer} />
        <AppText variant="titleSmall" color="onSecondaryContainer" style={{ flex: 1 }}>
          Never break your streak
        </AppText>
      </View>
      <AppText variant="bodySmall" color="onSecondaryContainer">
        A morning quest list, a nudge on training days, and a streak saver at night. Change times anytime in Status.
      </AppText>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button
          label="Turn on reminders"
          onPress={async () => {
            const ok = await requestReminderPermission();
            if (ok) {
              setEnabled(true);
              void rescheduleReminders();
            } else dismiss();
          }}
        />
        <Button label="Not now" variant="text" onPress={dismiss} />
      </View>
    </View>
  );
}
