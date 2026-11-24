import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { type IconName } from '@/components/icon';
import { space, useTheme } from '@/theme';

/** Two-line list item with a tinted icon tile, for read-only plan details. */
export function InfoRow({ icon, title, body, trailing, divider, tint }: { icon: IconName; title: string; body?: string; trailing?: string; divider?: boolean; tint?: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 60, borderTopWidth: divider ? 1 : 0, borderTopColor: c.hairline }}>
      <IconTile icon={icon} color={tint ?? c.secondary} size={36} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <AppText variant="titleSmall">{title}</AppText>
        {body ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {body}
          </AppText>
        ) : null}
      </View>
      {trailing ? (
        <AppText variant="labelSmall" color="onSurfaceVariant">
          {trailing}
        </AppText>
      ) : null}
    </View>
  );
}

export function BigNumber({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="labelSmall" color="onSurfaceVariant">
        {label}
      </AppText>
      <AppText variant="displaySmall">{value}</AppText>
      {hint ? (
        <AppText variant="bodySmall" color="onSurfaceVariant">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
