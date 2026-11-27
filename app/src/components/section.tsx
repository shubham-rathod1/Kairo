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
