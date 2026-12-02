import { LinearGradient } from 'expo-linear-gradient';
import type { RefObject, ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_SPACE } from '@/components/app-tabs';
import { AppText } from '@/components/app-text';
import { OfflineBanner } from '@/components/notices';
import { alpha, layout, space, useIsDark, useTheme } from '@/theme';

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
export function TabScreen({
  eyebrow,
  title,
  accessory,
  children,
  scrollRef,
  onScrollY,
}: {
  eyebrow?: string;
  title: string;
  accessory?: ReactNode;
  /** Kept for callers; the clean look has no top glow. */
  glow?: string;
  children: ReactNode;
  /** Optional, so a caller (the guided tour) can scroll and track the scroll offset. */
  scrollRef?: RefObject<ScrollView | null>;
  onScrollY?: (y: number) => void;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        ref={scrollRef}
        onScroll={onScrollY ? (e) => onScrollY(e.nativeEvent.contentOffset.y) : undefined}
        scrollEventThrottle={onScrollY ? 32 : undefined}
        contentContainerStyle={{ paddingTop: insets.top + space.xl, paddingHorizontal: layout.gutter, paddingBottom: insets.bottom + TAB_BAR_SPACE, gap: layout.section }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
          <View style={{ flex: 1, gap: space.xs }}>
            {eyebrow ? (
              <AppText variant="labelSmall" color="onSurfaceVariant">
                {eyebrow}
              </AppText>
            ) : null}
            <AppText variant="headline" numberOfLines={1} style={{ fontSize: 28, lineHeight: 34 }}>
              {title}
            </AppText>
          </View>
          {accessory}
        </View>
        <OfflineBanner />
        {children}
      </ScrollView>
    </View>
  );
}
