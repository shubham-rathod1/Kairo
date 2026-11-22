import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { STAT_META } from '@/lib/progress';
import type { ActiveQuest } from '@/store/game';
import { space, useTheme } from '@/theme';

/** Checkable quest list item. Row highlights on press; the check mark and XP pop on completion. */
export function QuestRow({ quest, done, onToggle, divider }: { quest: ActiveQuest; done: boolean; onToggle: () => void; divider: boolean }) {
  const c = useTheme();
  const pop = useSharedValue(1);

  useEffect(() => {
    if (done) {
      pop.value = withSequence(withSpring(1.25, { damping: 8 }), withSpring(1));
    }
  }, [done, pop]);

  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const meta = STAT_META[quest.stat];
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`${quest.title}, ${quest.xp} XP`}
      onPress={() => {
        Haptics.impactAsync(done ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        onToggle();
      }}
      android_ripple={{ color: c.ripple }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.lg,
        paddingHorizontal: space.lg,
        minHeight: 72,
        borderTopWidth: divider ? 1 : 0,
        borderTopColor: c.outlineVariant,
        backgroundColor: pressed && process.env.EXPO_OS !== 'android' ? c.surfaceContainerHigh : 'transparent',
      })}>
      <Animated.View style={checkStyle}>
        <Icon name={done ? 'checkCircle' : 'circle'} size={28} color={done ? c.success : c.outline} />
      </Animated.View>
      <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
        <AppText variant="titleSmall" color={done ? 'onSurfaceVariant' : 'onSurface'} style={{ textDecorationLine: done ? 'line-through' : 'none' }}>
          {quest.title}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <Icon name={meta.icon} size={14} color={c.onSurfaceVariant} />
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {meta.label} · {quest.cadence === 'weekly' ? 'This week' : 'Today'}
          </AppText>
        </View>
      </View>
      <Animated.View style={checkStyle}>
        <AppText variant="labelSmall" color={done ? 'success' : 'tertiary'}>
          +{quest.xp} XP
        </AppText>
      </Animated.View>
    </Pressable>
  );
}
