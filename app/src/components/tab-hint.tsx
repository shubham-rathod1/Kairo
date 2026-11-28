import { View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { TAB_HINTS, type HintTab } from '@/lib/tour';
import { useGuide } from '@/store/guide';
import { alpha, radius, space, useTheme } from '@/theme';

/** One-time tip at the top of a tab on its first visit. No entrance animation (it's routine content); it fades out on dismiss. "Replay the guide" in Settings brings it back. */
export function TabHint({ tab }: { tab: HintTab }) {
  const c = useTheme();
  const seen = useGuide((s) => !!s.hintsSeen[tab]);
  const dismiss = useGuide((s) => s.dismissHint);
  if (seen) return null;
  return (
    <Animated.View
      exiting={FadeOut.duration(180)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingLeft: space.lg, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: alpha(c.primary, 0.3), backgroundColor: alpha(c.primary, 0.1) }}>
      <IconTile icon="spark" color={c.primary} size={32} />
      <View style={{ flex: 1 }}>
        <AppText variant="bodySmall" color="onSurface">
          {TAB_HINTS[tab]}
        </AppText>
      </View>
      <Button label="Got it" variant="text" size="sm" onPress={() => dismiss(tab)} />
    </Animated.View>
  );
}
