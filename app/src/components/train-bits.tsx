import { Image, type ImageSource } from 'expo-image';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { PHOTOS } from '@/lib/photos';
import type { ExerciseDef } from '@/lib/train/catalog';
import { DEMO_ASPECT, demoFor } from '@/lib/train/media';
import { findTemplate } from '@/lib/train/templates';
import { findExercise } from '@/lib/train/catalog';
import { radius, space, useTheme } from '@/theme';

export const isTimed = (id: string) => findExercise(id)?.track === 'time';

/** The photo for a workout: its template's, or the barbell. */
export function workoutPhoto(r: { templateId?: string } | undefined): ImageSource {
  const t = findTemplate(r?.templateId);
  return t ? PHOTOS[t.photo] : PHOTOS.barbell;
}

/**
 * How to do a move: its looping demo when one exists (and no text tips then), else a quiet placeholder and
 * the short tips. Demos come from lib/train/media and only load when this is shown (rows render it when
 * opened). With Reduce motion on, the demo rests on its first frame until tapped.
 */
export function ExerciseDemo({ def, size = 200 }: { def: ExerciseDef; size?: number }) {
  const c = useTheme();
  const demo = demoFor(def.id);
  const swaps = def.swaps.length ? (
    <AppText variant="bodySmall" color="onSurfaceVariant">
      Swap for: {def.swaps.join(', ')}
    </AppText>
  ) : null;
  if (demo) {
    return (
      <View style={{ gap: space.md }}>
        <DemoClip source={demo.source} name={def.name} />
        {swaps}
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
      {swaps}
    </View>
  );
}

/** The 16:9 loop. Tap pauses or plays; Reduce motion starts it paused on the first frame. */
function DemoClip({ source, name }: { source: ImageSource; name: string }) {
  const c = useTheme();
  const reduceMotion = useReducedMotion();
  const ref = useRef<Image>(null);
  const [playing, setPlaying] = useState(!reduceMotion);
  const toggle = () => {
    if (playing) void ref.current?.stopAnimating();
    else void ref.current?.startAnimating();
    setPlaying(!playing);
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Demo of ${name}`}
      accessibilityHint={playing ? 'Pauses the demo' : 'Plays the demo'}
      onPress={toggle}
      style={{ borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: c.surfaceContainerHigh }}>
      <Image ref={ref} source={source} autoplay={playing} contentFit="cover" transition={120} style={{ width: '100%', aspectRatio: DEMO_ASPECT }} accessibilityIgnoresInvertColors />
      {playing ? null : (
        <View pointerEvents="none" style={{ position: 'absolute', left: space.sm, bottom: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, paddingVertical: space.xxs, borderRadius: radius.full, backgroundColor: c.surfaceContainerHighest }}>
          <Icon name="start" size={12} color={c.onSurface} />
          <AppText variant="labelSmall">Tap to play</AppText>
        </View>
      )}
    </Pressable>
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

