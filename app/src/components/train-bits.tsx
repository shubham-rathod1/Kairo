import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { PHOTOS } from '@/lib/photos';
import type { ExerciseDef } from '@/lib/train/catalog';
import { demoFor } from '@/lib/train/media';
import { minutesFor, type DayTemplate, type Level } from '@/lib/train/templates';
import { findExercise } from '@/lib/train/catalog';
import { radius, space, useIsDark, useTheme } from '@/theme';

export const isTimed = (id: string) => findExercise(id)?.track === 'time';

/** "6 moves · 50 min", or "3-day plan" for a plan. */
export function templateMeta(t: DayTemplate, level: Level) {
  if (t.days) return `${t.days.length}-day plan`;
  return `${t.items.length} moves · ${minutesFor(t.items, level, isTimed)} min`;
}

/** A day template in the Day templates row: photo on top, name, length and focus. */
export function TemplateCard({ template, level, onPress }: { template: DayTemplate; level: Level; onPress: () => void }) {
  const c = useTheme();
  const dark = useIsDark();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${template.name}, ${templateMeta(template, level)}`}
      onPress={onPress}
      android_ripple={{ color: c.ripple }}
      style={{ width: 168, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: c.surfaceContainer, borderWidth: dark ? 0 : 1, borderColor: c.hairline }}>
      <Image source={PHOTOS[template.photo]} contentFit="cover" style={{ height: 104 }} accessibilityIgnoresInvertColors />
      <View style={{ padding: space.md, gap: space.xxs }}>
        <AppText variant="titleSmall" numberOfLines={1}>
          {template.name}
        </AppText>
        <AppText variant="labelSmall" color="onSurfaceVariant" numberOfLines={1}>
          {templateMeta(template, level)}
        </AppText>
        <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
          {template.focus}
        </AppText>
      </View>
    </Pressable>
  );
}

/** One day of Your split. Today's day is ink-filled. */
export function SplitDayCard({ label, name, today, onPress }: { label: string; name: string; today: boolean; onPress?: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}, ${name}`}
      disabled={!onPress}
      onPress={onPress}
      android_ripple={{ color: c.ripple }}
      style={{ width: 150, minHeight: 84, padding: space.lg, gap: space.sm, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: today ? c.primary : c.surfaceContainer, borderWidth: today ? 0 : 1, borderColor: c.hairline }}>
      <AppText variant="labelSmall" style={{ color: today ? c.onPrimary : c.onSurfaceVariant }}>
        {label}
      </AppText>
      <AppText variant="titleSmall" numberOfLines={2} style={{ color: today ? c.onPrimary : c.onSurface }}>
        {name}
      </AppText>
    </Pressable>
  );
}

/**
 * How to do a move: its looping demo when one exists (and no text then), else a quiet placeholder and the
 * short tips. Demos come from lib/train/media.
 */
export function ExerciseDemo({ def, size = 200 }: { def: ExerciseDef; size?: number }) {
  const c = useTheme();
  const demo = demoFor(def.id);
  if (demo) {
    return (
      <View style={{ gap: space.xs }}>
        <Image
          source={demo.source}
          autoplay
          contentFit="contain"
          accessibilityLabel={`Looping demo of ${def.name}`}
          style={{ height: size, borderRadius: radius.md, backgroundColor: c.surfaceContainerHigh }}
        />
        {demo.credit ? (
          <AppText variant="labelSmall" color="onSurfaceVariant">
            {demo.credit}
          </AppText>
        ) : null}
      </View>
    );
  }
  const tips = def.note ? [def.note, ...def.tips] : def.tips;
  return (
    <View style={{ gap: space.md }}>
      <View
        accessibilityLabel={`No demo yet for ${def.name}`}
        style={{ height: Math.round(size * 0.5), borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: space.xs, backgroundColor: c.surfaceContainerHigh }}>
        <Icon name="train" size={28} color={c.onSurfaceVariant} />
        <AppText variant="labelSmall" color="onSurfaceVariant">
          Demo coming soon
        </AppText>
      </View>
      {tips.map((t) => (
        <View key={t} style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 7, backgroundColor: c.accent }} />
          <AppText variant="bodySmall" style={{ flex: 1 }}>
            {t}
          </AppText>
        </View>
      ))}
      {def.swaps.length ? (
        <AppText variant="bodySmall" color="onSurfaceVariant">
          Swap for: {def.swaps.join(', ')}
        </AppText>
      ) : null}
    </View>
  );
}

/** Small round "1" badge for an exercise's place in a list. */
export function NumberBadge({ n, on }: { n: number | string; on?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accentSoft : c.surfaceContainerHigh }}>
      <AppText variant="labelSmall" style={{ color: on ? c.accentText : c.onSurfaceVariant, letterSpacing: 0 }}>
        {n}
      </AppText>
    </View>
  );
}

