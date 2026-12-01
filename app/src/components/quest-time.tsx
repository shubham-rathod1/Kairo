import { Host, Switch } from '@expo/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Chip, ChipGroup } from '@/components/chip';
import { ClockDialog, HAS_CLOCK_DIAL } from '@/components/clock-dialog';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { TimeStepper } from '@/components/time-stepper';
import { clock, leadLabel, type Lead } from '@/lib/quest-alarms';
import { alpha, radius, space, useTheme } from '@/theme';

/** A quest's time: off (on the list all day), or a time with an optional alert before it. */
export type QuestTime = { on: boolean; minutes: number; alert: boolean; lead: Lead };

export const ALERTS: { value: Lead | 'off'; label: string }[] = [
  { value: 'off', label: 'No alert' },
  { value: 0, label: 'On time' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hr' },
];

/**
 * One switch, then (when on) a big time button that opens the clock dial on Android (drag the hand),
 * or an inline stepper elsewhere, and a single row of alert chips.
 */
export function QuestTimeFields({ value, onChange }: { value: QuestTime; onChange: (v: QuestTime) => void }) {
  const c = useTheme();
  const [dial, setDial] = useState(false);
  const set = (patch: Partial<QuestTime>) => onChange({ ...value, ...patch });
  const ring = value.alert ? (value.lead ? `Alert ${leadLabel(value.lead)} before, at ${clock(value.minutes - value.lead)}` : `Alert at ${clock(value.minutes)}`) : 'No alert, just shown on the quest';

  return (
    <Surface>
      <View style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={{ flex: 1, gap: space.xxs }}>
            <AppText variant="titleSmall">Set a time</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {value.on ? ring : 'No time: it stays on your list all day'}
            </AppText>
          </View>
          <Host matchContents seedColor={c.primary}>
            <Switch value={value.on} onValueChange={(on) => set({ on })} />
          </Host>
        </View>

        {value.on ? (
          <>
            {HAS_CLOCK_DIAL ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Time ${clock(value.minutes)}. Change`}
                onPress={() => setDial(true)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  paddingHorizontal: space.lg,
                  minHeight: 64,
                  borderRadius: radius.lg,
                  borderCurve: 'continuous',
                  backgroundColor: pressed ? alpha(c.accent, 0.24) : c.accentSoft,
                })}>
                <Icon name="clock" size={24} color={c.accentText} />
                <AppText variant="headline" style={{ color: c.accentText, flex: 1 }}>
                  {clock(value.minutes)}
                </AppText>
                <AppText variant="label" style={{ color: c.accentText }}>
                  Change
                </AppText>
              </Pressable>
            ) : (
              <TimeStepper minutes={value.minutes} onChange={(minutes) => set({ minutes })} label="Quest time" step={5} indent={0} />
            )}
            <View style={{ gap: space.sm }}>
              <AppText variant="labelSmall" color="onSurfaceVariant">
                Alert before
              </AppText>
              <ChipGroup>
                {ALERTS.map((a) => {
                  const on = a.value === 'off' ? !value.alert : value.alert && value.lead === a.value;
                  return <Chip key={a.label} label={a.label} selected={on} onPress={() => set(a.value === 'off' ? { alert: false } : { alert: true, lead: a.value })} />;
                })}
              </ChipGroup>
            </View>
          </>
        ) : null}
      </View>
      <ClockDialog open={dial} minutes={value.minutes} onPick={(minutes) => set({ minutes })} onClose={() => setDial(false)} />
    </Surface>
  );
}
