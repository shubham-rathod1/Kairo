import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { alpha, space, useIsDark, useTheme } from '@/theme';

/** Soft coloured light at the top of a screen, so each tab has its own mood. */
export function Glow({ color, height = 420 }: { color: string; height?: number }) {
  const dark = useIsDark();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height }}>
      <LinearGradient colors={[alpha(color, dark ? 0.26 : 0.16), alpha(color, dark ? 0.06 : 0.04), 'transparent']} locations={[0, 0.55, 1]} style={{ flex: 1 }} />
    </View>
  );
}

/**
 * Tab root screen: glow, large title block (eyebrow + title + trailing accessory)
 * and a scrolling body. Native headers are hidden on tab roots so the glow runs
 * edge to edge under the status bar.
 */
export function TabScreen({ eyebrow, title, accessory, glow, children }: { eyebrow?: string; title: string; accessory?: ReactNode; glow: string; children: ReactNode }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.lg, paddingBottom: space.xxxl, gap: space.xl }} showsVerticalScrollIndicator={false}>
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
          <Glow color={glow} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: space.xs, gap: space.md }}>
          <View style={{ flex: 1, gap: space.xxs }}>
            {eyebrow ? (
              <AppText variant="labelSmall" color="onSurfaceVariant">
                {eyebrow}
              </AppText>
            ) : null}
            <AppText variant="headline" numberOfLines={1} style={{ fontSize: 30, lineHeight: 36 }}>
              {title}
            </AppText>
          </View>
          {accessory}
        </View>
        {children}
      </ScrollView>
    </View>
  );
}
