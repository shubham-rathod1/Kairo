import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

/** Single-choice row (Material radio list item) with a leading icon and supporting text. */
export function OptionRow({ icon, title, body, selected, onPress }: { icon?: IconName; title: string; body: string; selected: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <View style={{ borderRadius: radius.lg, overflow: 'hidden' }}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress();
        }}
        android_ripple={{ color: c.ripple }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.lg,
          padding: space.lg,
          backgroundColor: selected ? c.primaryContainer : c.surfaceContainer,
        }}>
        {icon ? (
          <View style={{ width: 40, height: 40, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? c.primary : c.surfaceContainerHighest }}>
            <Icon name={icon} size={22} color={selected ? c.onPrimary : c.onSurfaceVariant} />
          </View>
        ) : null}
        <View style={{ flex: 1, gap: space.xxs }}>
          <AppText variant="titleSmall" color={selected ? 'onPrimaryContainer' : 'onSurface'}>
            {title}
          </AppText>
          <AppText variant="bodySmall" color={selected ? 'onPrimaryContainer' : 'onSurfaceVariant'}>
            {body}
          </AppText>
        </View>
        <Icon name={selected ? 'checkCircle' : 'circle'} size={22} color={selected ? c.primary : c.outline} />
      </Pressable>
    </View>
  );
}
