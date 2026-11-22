import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

/** Material 3 filter chip: outlined when off, tonal with a check when on. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <View style={{ borderRadius: radius.sm, overflow: 'hidden' }}>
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
          paddingLeft: selected ? space.sm : space.lg,
          paddingRight: space.lg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          borderRadius: radius.sm,
          borderWidth: 1,
          borderColor: selected ? 'transparent' : c.outlineVariant,
          backgroundColor: selected ? c.secondaryContainer : 'transparent',
        }}>
        {selected ? <Icon name="check" size={18} color={c.onSecondaryContainer} /> : null}
        <AppText variant="label" color={selected ? 'onSecondaryContainer' : 'onSurfaceVariant'}>
          {label}
        </AppText>
      </Pressable>
    </View>
  );
}

export function ChipGroup({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{children}</View>;
}
