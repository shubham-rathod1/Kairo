import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { AppText } from '@/components/app-text';
import { layout, radius, space, useTheme } from '@/theme';

/** A labelled group: a short title with an optional trailing action. */
export function Section({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 }}>
          <AppText variant="section">{title}</AppText>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

type Tone = 'surfaceContainerLow' | 'surfaceContainer' | 'surfaceContainerHigh';

/**
 * Card: a flat tonal fill with soft corners and no edge or shadow. `tint` gives the card a
 * faint wash of a colour (used sparingly, for a state like "day cleared").
 */
export function Surface({
  children,
  tone = 'surfaceContainer',
  padded = true,
  tint,
  style,
}: {
  children: ReactNode;
  tone?: Tone;
  padded?: boolean;
  tint?: string;
  style?: ViewStyle;
}) {
  const c = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: c[tone],
          borderRadius: radius.xl,
          borderCurve: 'continuous',
          padding: padded ? layout.gutter : 0,
          overflow: 'hidden',
        },
        style,
      ]}>
      {tint ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: tint }} /> : null}
      {children}
    </View>
  );
}

/**
 * Designed empty state for a list: icon on a soft wash, one line saying what goes here and why,
 * and the action that fills it. Use in place of a bare "Add" link.
 */
export function EmptyState({ icon, color, title, body, action }: { icon: ReactNode; color: string; title: string; body: string; action?: ReactNode }) {
  const c = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        gap: space.md,
        padding: space.xl,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: c.surfaceContainer,
      }}>
      <View style={{ width: 56, height: 56, borderRadius: 20, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: color }}>{icon}</View>
      <View style={{ gap: space.xs, alignItems: 'center' }}>
        <AppText variant="titleSmall" style={{ textAlign: 'center' }}>
          {title}
        </AppText>
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center', maxWidth: 280 }}>
          {body}
        </AppText>
      </View>
      {action}
    </View>
  );
}

/**
 * The one hero card per screen: a tonal container in the screen's accent, larger corners and
 * padding. Text inside uses `fg` (the matching "on container" colour).
 */
export function HeroCard({ bg, children, style }: { bg: string; children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ backgroundColor: bg, borderRadius: radius.hero, borderCurve: 'continuous', padding: layout.card, gap: space.lg, overflow: 'hidden' }, style]}>{children}</View>
  );
}
