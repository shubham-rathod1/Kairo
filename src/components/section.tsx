import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { radius, space, useTheme } from '@/theme';

/** A labelled group. Grouping comes from tonal surface + spacing, not borders or shadows. */
export function Section({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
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

export function Surface({ children, tone = 'surfaceContainer', padded = true }: { children: ReactNode; tone?: 'surfaceContainerLow' | 'surfaceContainer' | 'surfaceContainerHigh'; padded?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ backgroundColor: c[tone], borderRadius: radius.lg, borderCurve: 'continuous', padding: padded ? space.lg : 0, overflow: 'hidden' }}>
      {children}
    </View>
  );
}
