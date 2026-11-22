import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

/** Material 3 segmented buttons (single select). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: IconName }[]; onChange: (v: T) => void }) {
  const c = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', borderWidth: 1, borderColor: c.outline, borderRadius: radius.full, overflow: 'hidden' }}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(o.value);
            }}
            android_ripple={{ color: c.ripple }}
            style={{ flex: 1, minHeight: 44, flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.secondaryContainer : 'transparent', borderLeftWidth: i ? 1 : 0, borderLeftColor: c.outline }}>
            {on ? <Icon name="check" size={18} color={c.onSecondaryContainer} /> : o.icon ? <Icon name={o.icon} size={18} color={c.onSurface} /> : null}
            <AppText variant="label" color={on ? 'onSecondaryContainer' : 'onSurface'}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
