import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon, type IconName } from '@/components/icon';
import { space, useTheme } from '@/theme';

/** A logged entry: tinted icon tile, title, supporting line, trailing value and a delete action. */
export function LogRow({
  icon,
  title,
  body,
  value,
  valueColor,
  onDelete,
  divider,
  tint,
}: {
  icon: IconName;
  title: string;
  body?: string;
  value?: string;
  valueColor?: 'success' | 'error' | 'onSurface';
  onDelete?: () => void;
  divider?: boolean;
  tint?: string;
}) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: space.xs, minHeight: 68, borderTopWidth: divider ? 1 : 0, borderTopColor: c.hairline }}>
      <IconTile icon={icon} color={tint ?? c.secondary} size={38} />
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
        <AppText variant="number" color={valueColor ?? 'onSurface'} style={{ fontSize: 16, lineHeight: 20 }}>
          {value}
        </AppText>
      ) : null}
      {onDelete ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${title}`} onPress={onDelete} hitSlop={8} android_ripple={{ color: c.ripple, borderless: true, radius: 20 }} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" size={18} color={c.outline} />
        </Pressable>
      ) : (
        <View style={{ width: space.md }} />
      )}
    </View>
  );
}

export function EmptyRow({ text, icon = 'spark' }: { text: string; icon?: IconName }) {
  const c = useTheme();
  return (
    <View style={{ padding: space.xl, alignItems: 'center', gap: space.md }}>
      <IconTile icon={icon} color={c.outline} size={44} />
      <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center', maxWidth: 260 }}>
        {text}
      </AppText>
    </View>
  );
}
