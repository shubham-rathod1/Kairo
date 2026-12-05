import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

/** "How many: − 2 +" for a row logged more than once in a day. The numbers above it are the totals. */
export function QtyStepper({ label, value, onChange, hint }: { label: string; value: number; onChange: (n: number) => void; hint?: string }) {
  const c = useTheme();
  const step = (icon: IconName, by: number, a11y: string) => {
    const off = value + by < 1;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={a11y}
        disabled={off}
        hitSlop={6}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onChange(value + by);
        }}
        android_ripple={{ color: c.ripple, borderless: true, radius: 20 }}
        style={{ width: 36, height: 36, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainerHighest, opacity: off ? 0.4 : 1 }}>
        <Icon name={icon} size={16} color={c.onSurface} />
      </Pressable>
    );
  };
  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.max(1, value + (e.nativeEvent.actionName === 'increment' ? 1 : -1)))}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingLeft: space.lg, borderRadius: radius.md, backgroundColor: c.surfaceContainer }}>
      <View style={{ flex: 1, gap: space.xxs }}>
        <AppText variant="titleSmall">{label}</AppText>
        {hint ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {hint}
          </AppText>
        ) : null}
      </View>
      {step('minus', -1, `One less, ${label}`)}
      <AppText variant="number" style={{ minWidth: 24, textAlign: 'center', fontSize: 18 }}>
        {value}
      </AppText>
      {step('add', 1, `One more, ${label}`)}
    </View>
  );
}
