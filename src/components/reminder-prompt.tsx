import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Surface } from '@/components/section';
import { notificationsSupported } from '@/lib/notifications';
import { requestReminderPermission, rescheduleReminders } from '@/lib/reminders';
import { useReminders } from '@/store/reminders';
import { alpha, space, useTheme } from '@/theme';

/** One-time card on Quests asking to turn on reminders. Hidden once enabled, dismissed, or unsupported. */
export function ReminderPrompt() {
  const c = useTheme();
  const enabled = useReminders((s) => s.enabled);
  const dismissed = useReminders((s) => s.promptDismissed);
  const setEnabled = useReminders((s) => s.setEnabled);
  const dismiss = useReminders((s) => s.dismissPrompt);
  if (enabled || dismissed || !notificationsSupported) return null;

  return (
    <Surface tint={alpha(c.secondary, 0.12)}>
      <View style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <IconTile icon="schedule" color={c.secondary} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="titleSmall">Never break your streak</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Morning quests, training-day nudges and a streak saver at night.
            </AppText>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button
            label="Turn on"
            size="sm"
            onPress={async () => {
              const ok = await requestReminderPermission();
              if (ok) {
                setEnabled(true);
                void rescheduleReminders();
              } else dismiss();
            }}
          />
          <Button label="Not now" variant="text" size="sm" onPress={dismiss} />
        </View>
      </View>
    </Surface>
  );
}
