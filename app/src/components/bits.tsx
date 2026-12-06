import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { Surface } from '@/components/section';
import { INK, alpha, radius, space, useTheme } from '@/theme';

/** Rounded-square icon on a soft wash of its own colour. */
export function IconTile({ icon, color, size = 40, filled }: { icon: IconName; color: string; size?: number; filled?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        borderCurve: 'continuous',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: filled ? color : alpha(color, 0.14),
      }}>
      <Icon name={icon} size={size * 0.52} color={filled ? INK : color} />
    </View>
  );
}

/** Small rounded badge, e.g. "+40 XP" or "Storm tier". */
export function Pill({ label, color, icon, solid }: { label: string; color: string; icon?: IconName; solid?: boolean }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        paddingHorizontal: space.sm + 2,
        height: 28,
        borderRadius: radius.full,
        backgroundColor: solid ? color : alpha(color, 0.14),
        alignSelf: 'flex-start',
      }}>
      {icon ? <Icon name={icon} size={14} color={solid ? INK : color} /> : null}
      <AppText variant="labelSmall" style={{ color: solid ? INK : color, letterSpacing: 0.8 }}>
        {label}
      </AppText>
    </View>
  );
}

/** Bento tile: label, big number, optional hint and accent icon. */
export function StatTile({ label, value, unit, hint, icon, color, children }: { label: string; value: string; unit?: string; hint?: string; icon?: IconName; color?: string; children?: ReactNode }) {
  const c = useTheme();
  const accent = color ?? c.primary;
  return (
    <View style={{ flex: 1 }}>
      <Surface style={{ flex: 1 }}>
        <View style={{ gap: space.sm, flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <AppText variant="labelSmall" color="onSurfaceVariant" numberOfLines={1} style={{ flexShrink: 1 }}>
              {label}
            </AppText>
            {icon ? <Icon name={icon} size={18} color={accent} /> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.xs }}>
            <AppText variant="displaySmall" numberOfLines={1} adjustsFontSizeToFit>
              {value}
            </AppText>
            {unit ? (
              <AppText variant="label" color="onSurfaceVariant">
                {unit}
              </AppText>
            ) : null}
          </View>
          {children}
          {hint ? (
            <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={2}>
              {hint}
            </AppText>
          ) : null}
        </View>
      </Surface>
    </View>
  );
}

export function Row({ children, gap = space.md }: { children: ReactNode; gap?: number }) {
  return <View style={{ flexDirection: 'row', gap, alignItems: 'stretch' }}>{children}</View>;
}
