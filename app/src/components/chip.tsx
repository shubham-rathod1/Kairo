import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { alpha, radius, space, useTheme } from '@/theme';

/** Selectable pill: glass when off, accent-washed with a check when on. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <View style={{ borderRadius: radius.full, overflow: 'hidden' }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress();
        }}
        android_ripple={{ color: c.ripple }}
        style={{
          minHeight: 40,
          paddingLeft: selected ? space.md : space.lg,
          paddingRight: space.lg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.xs + 2,
          borderRadius: radius.full,
          borderWidth: 1,
          borderColor: selected ? alpha(c.primary, 0.6) : c.hairline,
          backgroundColor: selected ? alpha(c.primary, 0.18) : c.surfaceContainer,
        }}>
        {selected ? <Icon name="check" size={16} color={c.primary} /> : null}
        <AppText variant="label" color={selected ? 'onSurface' : 'onSurfaceVariant'} style={{ fontWeight: '600' }}>
          {label}
        </AppText>
      </Pressable>
    </View>
  );
}

export function ChipGroup({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{children}</View>;
}
