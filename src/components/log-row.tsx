import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

/** A logged entry: leading icon, title, supporting line, trailing value and a delete action. */
export function LogRow({ icon, title, body, value, valueColor, onDelete, divider }: { icon: IconName; title: string; body?: string; value?: string; valueColor?: 'success' | 'error' | 'onSurface'; onDelete?: () => void; divider?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingLeft: space.lg, paddingRight: space.xs, minHeight: 64, borderTopWidth: divider ? 1 : 0, borderTopColor: c.outlineVariant }}>
      <View style={{ width: 36, height: 36, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceContainerHighest }}>
        <Icon name={icon} size={20} color={c.secondary} />
      </View>
      <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
        <AppText variant="titleSmall" numberOfLines={1}>
          {title}
        </AppText>
        {body ? (
          <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={2}>
            {body}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="label" color={valueColor ?? 'onSurface'}>
          {value}
        </AppText>
      ) : null}
      {onDelete ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${title}`} onPress={onDelete} hitSlop={8} android_ripple={{ color: c.ripple, borderless: true, radius: 20 }} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" size={20} color={c.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyRow({ text }: { text: string }) {
  return (
    <View style={{ padding: space.lg }}>
      <AppText variant="bodySmall" color="onSurfaceVariant">
        {text}
      </AppText>
    </View>
  );
}
