import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Icon } from '@/components/icon';
import { STAT_META } from '@/lib/progress';
import type { ActiveQuest } from '@/store/game';
import { STAT_COLORS, alpha, radius, space, useTheme } from '@/theme';

/**
 * Quest card: stat-coloured tile, title, stat + cadence, XP reward and a big round check.
 * Completed cards dim, the check fills with the stat colour and pops.
 */
export function QuestRow({ quest, done, onToggle }: { quest: ActiveQuest; done: boolean; onToggle: () => void; divider?: boolean }) {
  const c = useTheme();
  const pop = useSharedValue(1);
  const color = STAT_COLORS[quest.stat];

  useEffect(() => {
    if (done) pop.value = withSequence(withSpring(1.2, { damping: 7 }), withSpring(1));
  }, [done, pop]);

  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const meta = STAT_META[quest.stat];

  return (
    <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', borderWidth: 1, borderColor: done ? alpha(color, 0.25) : c.hairline, backgroundColor: c.surfaceContainer }}>
      {done ? <LinearGradient pointerEvents="none" colors={[alpha(color, 0.14), 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={`${quest.title}, ${quest.xp} XP`}
        onPress={() => {
          Haptics.impactAsync(done ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          onToggle();
        }}
        android_ripple={{ color: alpha(color, 0.18) }}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          padding: space.md,
          paddingRight: space.lg,
          minHeight: 72,
          backgroundColor: pressed && process.env.EXPO_OS !== 'android' ? c.surfaceContainerHigh : 'transparent',
        })}>
        <IconTile icon={meta.icon} color={color} size={44} />
        <View style={{ flex: 1, gap: space.xxs + 1 }}>
          <AppText variant="titleSmall" color={done ? 'onSurfaceVariant' : 'onSurface'} numberOfLines={2} style={{ textDecorationLine: done ? 'line-through' : 'none' }}>
            {quest.title}
          </AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <AppText variant="bodySmall" style={{ color, fontWeight: '600' }}>
              {meta.label}
            </AppText>
            <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: c.outline }} />
            <AppText variant="bodySmall" color="tertiary" style={{ fontWeight: '700' }}>
              +{quest.xp} XP
            </AppText>
          </View>
        </View>
        <Animated.View style={checkStyle}>
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: done ? color : 'transparent',
              borderWidth: done ? 0 : 2,
              borderColor: c.outline,
            }}>
            {done ? <Icon name="check" size={20} color="#0A0A12" /> : null}
          </View>
        </Animated.View>
      </Pressable>
    </View>
  );
}
