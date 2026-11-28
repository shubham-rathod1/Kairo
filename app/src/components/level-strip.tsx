import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { XpBar } from '@/components/xp-bar';
import { levelFromXp, tierForLevel } from '@/lib/progress';
import { TIER_COLORS, alpha, radius, space, useTheme } from '@/theme';

/** One line on Quests: tier, level, a thin XP bar and the streak. Tapping it opens Status. */
export function LevelStrip({ totalXp, streak }: { totalXp: number; streak: number }) {
  const c = useTheme();
  const { level, into, needed, progress } = levelFromXp(totalXp);
  const tier = tierForLevel(level);
  const colors = TIER_COLORS[tier.id] ?? [c.accentStart, c.accentEnd];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tier.name} tier, level ${level}, ${into} of ${needed} XP, ${streak} day streak. Opens status`}
      onPress={() => router.navigate('/status')}
      android_ripple={{ color: c.ripple }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.md,
        height: 44,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: c.hairline,
        backgroundColor: pressed && process.env.EXPO_OS !== 'android' ? c.surfaceContainerHigh : c.surfaceContainer,
        overflow: 'hidden',
      })}>
      <View style={{ paddingHorizontal: space.sm, height: 22, borderRadius: radius.full, justifyContent: 'center', backgroundColor: alpha(colors[0], 0.16), borderWidth: 1, borderColor: alpha(colors[0], 0.3) }}>
        <AppText variant="labelSmall" style={{ color: colors[0], letterSpacing: 0.8, fontSize: 10.5 }}>
          {tier.name}
        </AppText>
      </View>
      <AppText variant="number" style={{ fontSize: 15, lineHeight: 18 }}>
        LV {level}
      </AppText>
      <View style={{ flex: 1 }}>
        <XpBar progress={progress} height={4} colors={colors} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xxs }}>
        <Icon name="flame" size={16} color={streak ? c.tertiary : c.outline} />
        <AppText variant="number" style={{ fontSize: 15, lineHeight: 18, color: streak ? c.tertiary : c.onSurfaceVariant }}>
          {streak}
        </AppText>
      </View>
    </Pressable>
  );
}
