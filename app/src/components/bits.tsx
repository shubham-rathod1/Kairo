import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { Surface } from '@/components/section';
import { dayKey } from '@/lib/progress';
import { alpha, radius, space, useTheme } from '@/theme';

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
        borderWidth: filled ? 0 : 1,
        borderColor: alpha(color, 0.22),
      }}>
      <Icon name={icon} size={size * 0.52} color={filled ? '#0A0A12' : color} />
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
        height: 26,
        borderRadius: radius.full,
        backgroundColor: solid ? color : alpha(color, 0.14),
        borderWidth: solid ? 0 : 1,
        borderColor: alpha(color, 0.25),
        alignSelf: 'flex-start',
      }}>
      {icon ? <Icon name={icon} size={14} color={solid ? '#0A0A12' : color} /> : null}
      <AppText variant="labelSmall" style={{ color: solid ? '#0A0A12' : color, letterSpacing: 0.8 }}>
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
      <Surface tint={alpha(accent, 0.1)} style={{ flex: 1 }}>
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

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** This week, Monday to Sunday: filled flame for active days, ring for today. */
export function WeekStrip({ activeDays, colors }: { activeDays: string[]; colors: readonly [string, string] }) {
  const c = useTheme();
  const active = new Set(activeDays);
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const today = dayKey(now);

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {DAY_LETTERS.map((letter, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const key = dayKey(d);
        const on = active.has(key);
        const isToday = key === today;
        const future = key > today;
        return (
          <View key={key} style={{ alignItems: 'center', gap: space.xs + 2 }}>
            <AppText variant="labelSmall" color={isToday ? 'onSurface' : 'onSurfaceVariant'} style={{ letterSpacing: 0 }}>
              {letter}
            </AppText>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: radius.full,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: isToday && !on ? 1.5 : 0,
                borderColor: colors[0],
                backgroundColor: on ? 'transparent' : future ? 'transparent' : c.surfaceContainerHighest,
                opacity: future ? 0.45 : 1,
              }}>
              {on ? <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
              {on ? (
                <Icon name="flame" size={18} color="#0A0A12" />
              ) : (
                <AppText variant="label" color="onSurfaceVariant" style={{ fontSize: 12 }}>
                  {d.getDate()}
                </AppText>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Round gradient action used in tab headers, e.g. "log workout". */
export function RoundAction({ icon, label, onPress, colors }: { icon: IconName; label: string; onPress: () => void; colors?: readonly [string, string] }) {
  const c = useTheme();
  return (
    <View style={{ width: 44, height: 44, borderRadius: 22, overflow: 'hidden' }}>
      <LinearGradient colors={colors ?? [c.accentStart, c.accentEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} android_ripple={{ color: 'rgba(255,255,255,0.25)' }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={24} color="#0A0A12" />
      </Pressable>
    </View>
  );
}
