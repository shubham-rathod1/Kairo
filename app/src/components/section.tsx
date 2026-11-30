import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { AppText } from '@/components/app-text';
import { radius, space, useTheme } from '@/theme';

/** A labelled group: small-caps title with an optional trailing action. */
export function Section({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xs }}>
          <AppText variant="labelSmall" color="onSurfaceVariant">
            {title}
          </AppText>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

type Tone = 'surfaceContainerLow' | 'surfaceContainer' | 'surfaceContainerHigh';

/**
 * Glass card: tonal fill, a hairline edge and a faint top sheen so cards lift off the
 * near-black background without drop shadows. `tint` washes the card with a colour.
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
          borderWidth: 1,
          borderColor: c.hairline,
          padding: padded ? space.lg : 0,
          overflow: 'hidden',
        },
        style,
      ]}>
      <LinearGradient
        pointerEvents="none"
        colors={tint ? [tint, 'transparent'] : [c.highlight, 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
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
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: c.outline,
        backgroundColor: c.surfaceContainerLow,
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
