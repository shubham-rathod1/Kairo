import { Host, Switch } from '@expo/ui';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { Section, Surface } from '@/components/section';
import { requestReminderPermission, rescheduleReminders } from '@/lib/reminders';
import { formatTime, useReminders, type ReminderId } from '@/store/reminders';
import { radius, space, useTheme } from '@/theme';

const ROWS: { id: ReminderId; icon: IconName; title: string; body: string }[] = [
  { id: 'morning', icon: 'bolt', title: 'Daily quests', body: 'Every morning: what is on today and the XP at stake' },
  { id: 'workout', icon: 'train', title: 'Training days', body: 'Only on your split days, skipped once you log a workout' },
  { id: 'meals', icon: 'fuel', title: 'Meal check', body: 'Skipped once you hit your protein target' },
  { id: 'streak', icon: 'flame', title: 'Streak saver', body: 'Only when quests are still open that evening' },
  { id: 'money', icon: 'wallet', title: 'Weekly money review', body: 'Sundays: spending against this month’s budget' },
];

export default function RemindersScreen() {
  const c = useTheme();
  const enabled = useReminders((s) => s.enabled);
  const items = useReminders((s) => s.items);
  const setEnabled = useReminders((s) => s.setEnabled);
  const setItem = useReminders((s) => s.setItem);
  const [denied, setDenied] = useState(false);

  const toggleAll = async (on: boolean) => {
    if (!on) return setEnabled(false);
    const granted = process.env.EXPO_OS === 'web' ? true : await requestReminderPermission();
    setDenied(!granted);
    setEnabled(granted);
    if (granted) void rescheduleReminders();
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl, paddingBottom: space.xxxl }}>
      <Surface>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="title">Reminders</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Smart nudges that skip anything you have already done.
            </AppText>
          </View>
          <Host matchContents seedColor={c.primary}>
            <Switch value={enabled} onValueChange={(v) => void toggleAll(v)} />
          </Host>
        </View>
      </Surface>

      {denied ? (
        <View style={{ backgroundColor: c.errorContainer, borderRadius: radius.md, padding: space.lg, gap: space.md }}>
          <AppText variant="bodySmall" style={{ color: c.onSurface }}>
            Notifications are blocked for Kairo. Allow them in system settings to get reminders.
          </AppText>
          <Button label="Open settings" variant="tonal" onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}

      <Section title="What and when">
        <Surface padded={false}>
          {ROWS.map((r, i) => {
            const item = items[r.id];
            const active = enabled && item.on;
            return (
              <View key={r.id} style={{ padding: space.lg, gap: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.outlineVariant, opacity: enabled ? 1 : 0.5 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
                  <Icon name={r.icon} size={22} color={c.secondary} />
                  <View style={{ flex: 1, gap: space.xxs }}>
                    <AppText variant="titleSmall">{r.title}</AppText>
                    <AppText variant="bodySmall" color="onSurfaceVariant">
                      {r.body}
                    </AppText>
                  </View>
                  <Host matchContents seedColor={c.primary}>
                    <Switch value={item.on} disabled={!enabled} onValueChange={(v) => setItem(r.id, { on: v })} />
                  </Host>
                </View>
                {active ? <TimeStepper minutes={item.minutes} onChange={(m) => setItem(r.id, { minutes: m })} label={r.title} /> : null}
              </View>
            );
          })}
        </Surface>
      </Section>
    </ScrollView>
  );
}

/** 15-minute steps; long press jumps an hour. */
function TimeStepper({ minutes, onChange, label }: { minutes: number; onChange: (m: number) => void; label: string }) {
  const c = useTheme();
  const shift = (delta: number) => onChange((minutes + delta + 1440) % 1440);
  const btn = (icon: IconName, delta: number, a11y: string) => (
    <View style={{ borderRadius: radius.full, overflow: 'hidden' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={a11y}
        onPress={() => shift(delta)}
        onLongPress={() => shift(delta * 4)}
        android_ripple={{ color: c.ripple }}
        style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainerHighest }}>
        <Icon name={icon} size={20} color={c.onSurface} />
      </Pressable>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: 38 }}>
      {btn('minus', -15, `${label} 15 minutes earlier`)}
      <AppText variant="headline" accessibilityLiveRegion="polite" style={{ minWidth: 104, textAlign: 'center' }}>
        {formatTime(minutes)}
      </AppText>
      {btn('add', 15, `${label} 15 minutes later`)}
    </View>
  );
}
