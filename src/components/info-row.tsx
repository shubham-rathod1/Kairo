import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { space, useTheme } from '@/theme';

/** Two-line list item with a leading icon, for read-only plan details. */
export function InfoRow({ icon, title, body, trailing, divider }: { icon: IconName; title: string; body?: string; trailing?: string; divider?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 56, borderTopWidth: divider ? 1 : 0, borderTopColor: c.outlineVariant }}>
      <Icon name={icon} size={22} color={c.secondary} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <AppText variant="titleSmall">{title}</AppText>
        {body ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {body}
          </AppText>
        ) : null}
      </View>
      {trailing ? (
        <AppText variant="label" color="onSurfaceVariant">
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
