import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon, type IconName } from '@/components/icon';
import { alpha, radius, space, useTheme } from '@/theme';

/** Single-choice card with a leading icon tile and supporting text; the edge lights up when chosen. */
export function OptionRow({ icon, title, body, selected, onPress }: { icon?: IconName; title: string; body: string; selected: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', borderWidth: 1, borderColor: selected ? alpha(c.primary, 0.7) : c.hairline }}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress();
        }}
        android_ripple={{ color: c.ripple }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, backgroundColor: selected ? alpha(c.primary, 0.14) : c.surfaceContainer }}>
        {icon ? <IconTile icon={icon} color={selected ? c.primary : c.onSurfaceVariant} size={42} /> : null}
        <View style={{ flex: 1, gap: space.xxs }}>
          <AppText variant="titleSmall">{title}</AppText>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {body}
          </AppText>
        </View>
        <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: selected ? 0 : 2, borderColor: c.outline, backgroundColor: selected ? c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {selected ? <Icon name="check" size={16} color={c.onPrimary} /> : null}
        </View>
      </Pressable>
    </View>
  );
}
