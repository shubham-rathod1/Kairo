import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { formatTime } from '@/store/reminders';
import { radius, space, useTheme } from '@/theme';

/** Time of day in `step`-minute steps (15 by default); long press jumps four steps. */
export function TimeStepper({ minutes, onChange, label, step = 15, indent = 38 }: { minutes: number; onChange: (m: number) => void; label: string; step?: number; indent?: number }) {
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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: indent }}>
      {btn('minus', -step, `${label} ${step} minutes earlier`)}
      <AppText variant="headline" accessibilityLiveRegion="polite" style={{ minWidth: 104, textAlign: 'center' }}>
        {formatTime(minutes)}
      </AppText>
      {btn('add', step, `${label} ${step} minutes later`)}
    </View>
  );
}
