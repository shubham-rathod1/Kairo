import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

/** Segmented control: a glass track with the selected option raised on a lighter pill. */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: IconName }[]; onChange: (v: T) => void }) {
  const c = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', padding: 4, gap: 4, backgroundColor: c.surfaceContainer, borderRadius: radius.full, borderWidth: 1, borderColor: c.hairline }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <View key={o.value} style={{ flex: 1, borderRadius: radius.full, overflow: 'hidden' }}>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onChange(o.value);
              }}
              android_ripple={{ color: c.ripple }}
              style={{ minHeight: 40, flexDirection: 'row', gap: space.xs + 2, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.surfaceContainerHighest : 'transparent', borderRadius: radius.full }}>
              {o.icon ? <Icon name={o.icon} size={16} color={on ? c.onSurface : c.onSurfaceVariant} /> : null}
              <AppText variant="label" color={on ? 'onSurface' : 'onSurfaceVariant'}>
                {o.label}
              </AppText>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
