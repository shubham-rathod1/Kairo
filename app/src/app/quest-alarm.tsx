import { Host, Switch } from '@expo/ui';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Surface } from '@/components/section';
import { TimeStepper } from '@/components/time-stepper';
import { clock, type Lead } from '@/lib/quest-alarms';
import { requestReminderPermission, rescheduleReminders } from '@/lib/reminders';
import { useGame } from '@/store/game';
import { useQuestAlarms } from '@/store/quest-alarms';
import { space, useTheme } from '@/theme';

const LEADS: { value: Lead; label: string }[] = [
  { value: 0, label: 'At the time' },
  { value: 5, label: '5 min before' },
  { value: 10, label: '10 min before' },
];
const PRESETS = [7 * 60, 12 * 60 + 30, 18 * 60, 21 * 60];

/** Set an alarm on one quest: a time, how early, on or off. Opened by long-pressing a quest row. */
export default function QuestAlarmScreen() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const quest = useGame((s) => s.quests.find((q) => q.id === id));
  const existing = useQuestAlarms((s) => (id ? s.alarms[id] : undefined));
  const setAlarm = useQuestAlarms((s) => s.set);
  const removeAlarm = useQuestAlarms((s) => s.remove);
  const [minutes, setMinutes] = useState(existing?.minutes ?? 20 * 60);
  const [lead, setLead] = useState<Lead>(existing?.lead ?? 0);
  const [on, setOn] = useState(existing?.on ?? true);
  const [denied, setDenied] = useState(false);

  if (!quest) {
    return (
      <FormScreen title="Quest not found" body="It may have changed with a new plan." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={quest.title}
      body="Kairo rings at this time every day until you tick the quest off."
      cta={on ? `Save alarm · ${clock(minutes - lead)}` : 'Save'}
      canSubmit
      onSubmit={async () => {
        if (on && !(await requestReminderPermission())) {
          setDenied(true);
          return;
        }
        setAlarm(quest.id, { on, minutes, lead });
        void rescheduleReminders();
        router.back();
      }}
      footer={
        existing ? (
          <Button
            label="Remove alarm"
            variant="danger"
            icon="delete"
            onPress={() => {
              removeAlarm(quest.id);
              void rescheduleReminders();
              router.back();
            }}
          />
        ) : undefined
      }>
      <Surface>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="titleSmall">Remind me</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Alarm-style: its own sound and vibration
            </AppText>
          </View>
          <Host matchContents seedColor={c.primary}>
            <Switch value={on} onValueChange={setOn} />
          </Host>
        </View>
      </Surface>

      <View style={{ gap: space.md, opacity: on ? 1 : 0.5 }} pointerEvents={on ? 'auto' : 'none'}>
        <AppText variant="labelSmall" color="onSurfaceVariant">
          Time
        </AppText>
        <TimeStepper minutes={minutes} onChange={setMinutes} label="Alarm" step={5} indent={0} />
        <ChipGroup>
          {PRESETS.map((m) => (
            <Chip key={m} label={clock(m)} selected={minutes === m} onPress={() => setMinutes(m)} />
          ))}
        </ChipGroup>
        <AppText variant="labelSmall" color="onSurfaceVariant" style={{ marginTop: space.sm }}>
          Ring
        </AppText>
        <ChipGroup>
          {LEADS.map((l) => (
            <Chip key={l.value} label={l.label} selected={lead === l.value} onPress={() => setLead(l.value)} />
          ))}
        </ChipGroup>
      </View>

      {denied ? (
        <View style={{ backgroundColor: c.errorContainer, borderRadius: 12, padding: space.lg, gap: space.md }}>
          <AppText variant="bodySmall" style={{ color: c.onSurface }}>
            Notifications are blocked for Kairo. Allow them in settings so the alarm can ring.
          </AppText>
          <Button label="Open settings" variant="tonal" onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}

      {process.env.EXPO_OS === 'android' ? (
        <AppText variant="bodySmall" color="onSurfaceVariant">
          For alarms to the minute, allow “Alarms &amp; reminders” for Kairo in Android settings. Without it Android may ring a few minutes late.
        </AppText>
      ) : null}
      {process.env.EXPO_OS === 'android' ? <Button label="Open Android settings" variant="text" size="sm" onPress={() => void Linking.openSettings()} /> : null}
    </FormScreen>
  );
}
