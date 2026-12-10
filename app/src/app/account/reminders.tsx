import { Host, Switch } from '@expo/ui';
import { useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { Section, Surface } from '@/components/section';
import { Segmented } from '@/components/segmented';
import { TimeStepper } from '@/components/time-stepper';
import { previewTone, requestReminderPermission, rescheduleReminders } from '@/lib/reminders';
import { TONES, type ToneId } from '@/lib/tones';
import { useReminders, type ReminderId } from '@/store/reminders';
import { radius, space, useTheme } from '@/theme';

type Row = { id: ReminderId; icon: IconName; title: string; body: string };

const DAY_ROWS: Row[] = [
  { id: 'goodMorning', icon: 'sun', title: 'Good morning', body: 'A friendly start to the day, a new line each morning' },
  { id: 'goodEvening', icon: 'smiley', title: 'Good evening', body: 'A calm check-in to log the day and slow down' },
  { id: 'bedtime', icon: 'sleep', title: 'Bedtime', body: 'A nudge to wind down so you sleep on time' },
];

const ROWS: Row[] = [
  { id: 'morning', icon: 'bolt', title: 'Daily quests', body: 'Every morning: what is on today and the XP at stake' },
  { id: 'workout', icon: 'train', title: 'Training days', body: 'Only on days your workouts are set for, skipped once you log one' },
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
  const tone = useReminders((s) => s.tone);
  const alarmTone = useReminders((s) => s.alarmTone);
  const setTone = useReminders((s) => s.setTone);
  const setAlarmTone = useReminders((s) => s.setAlarmTone);
  const [denied, setDenied] = useState(false);
  const toneOptions = TONES.map((t) => ({ value: t.id, label: t.id === 'system' ? 'Phone' : t.title }));

  const preview = async (t: ToneId, kind: 'reminder' | 'alarm') => {
    const ok = await previewTone(t, kind).catch(() => false);
    if (!ok) setDenied(true);
  };

  const rows = (list: Row[]) => (
    <Surface padded={false}>
      {list.map((r, i) => {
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
  );

  const tonePicker = (title: string, body: string, value: ToneId, onChange: (t: ToneId) => void, kind: 'reminder' | 'alarm') => (
    <View style={{ padding: space.lg, gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <Icon name={kind === 'alarm' ? 'schedule' : 'bell'} size={22} color={c.secondary} />
        <View style={{ flex: 1, gap: space.xxs }}>
          <AppText variant="titleSmall">{title}</AppText>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {body}
          </AppText>
        </View>
        {process.env.EXPO_OS !== 'web' ? <Button label="Play" icon="music" variant="text" size="sm" onPress={() => void preview(value, kind)} /> : null}
      </View>
      <Segmented value={value} options={toneOptions} onChange={onChange} />
    </View>
  );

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

      <Section title="Your day">{rows(DAY_ROWS)}</Section>

      <Section title="Progress nudges">{rows(ROWS)}</Section>

      <Section title="Sound">
        <Surface padded={false}>
          {tonePicker('Reminder sound', 'Reminders and bill alerts', tone, setTone, 'reminder')}
          <View style={{ height: 1, backgroundColor: c.outlineVariant }} />
          {tonePicker('Quest alarm sound', 'Alarms you set on single quests', alarmTone, setAlarmTone, 'alarm')}
        </Surface>
      </Section>
    </ScrollView>
  );
}
