import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon, type IconName } from '@/components/icon';
import { space, useTheme } from '@/theme';

/** List row for Status and Settings: icon tile, title, optional body, chevron when tappable. */
export function ActionRow({ icon, title, body, onPress, divider, danger, trailingIcon, tint }: { icon: IconName; title: string; body?: string; onPress?: () => void; divider?: boolean; danger?: boolean; trailingIcon?: IconName; tint?: string }) {
  const c = useTheme();
  const color = danger ? c.error : (tint ?? c.onSurfaceVariant);
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      android_ripple={{ color: c.ripple }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 60, paddingVertical: space.md, borderTopWidth: divider ? 1 : 0, borderTopColor: c.hairline }}>
      <IconTile icon={icon} color={color} size={36} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <AppText variant="titleSmall" style={danger ? { color: c.error } : undefined} numberOfLines={1}>
          {title}
        </AppText>
        {body ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {body}
          </AppText>
        ) : null}
      </View>
      {trailingIcon ? <Icon name={trailingIcon} size={20} color={color} /> : onPress ? <Icon name="chevron" size={22} color={c.outline} /> : null}
    </Pressable>
  );
}
