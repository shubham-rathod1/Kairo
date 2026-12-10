import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Surface } from '@/components/section';
import { notificationsSupported } from '@/lib/notifications';
import { requestReminderPermission, rescheduleReminders } from '@/lib/reminders';
import { showReminderPrompt, useReminders } from '@/store/reminders';
import { alpha, space, useTheme } from '@/theme';

/** One-time card on Quests asking to turn on reminders. Hidden once enabled, dismissed, or unsupported. */
export function ReminderPrompt() {
  const c = useTheme();
  const show = useReminders((s) => showReminderPrompt(s));
  const setEnabled = useReminders((s) => s.setEnabled);
  const dismiss = useReminders((s) => s.dismissPrompt);
  if (!show || !notificationsSupported) return null;

  return (
    <Surface tint={alpha(c.secondary, 0.12)}>
      <View style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <IconTile icon="schedule" color={c.secondary} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="titleSmall">Never break your streak</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              A good-morning hello, training-day nudges, a streak saver and a bedtime wind-down.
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
              } else dismiss(true);
            }}
          />
          <Button label="Not now" variant="text" size="sm" onPress={() => dismiss()} />
        </View>
      </View>
    </Surface>
  );
}
