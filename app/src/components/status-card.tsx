import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Pill } from '@/components/bits';
import { ProgressRing } from '@/components/progress-ring';
import { Surface } from '@/components/section';
import { levelFromXp, nextTier, streakLabel, tierForLevel } from '@/lib/progress';
import { TIER_COLORS, alpha, space, useTheme } from '@/theme';

/** Hero: tier-coloured level ring with the level number, XP to next level and next tier. */
export function StatusCard({ totalXp, streak }: { name: string; totalXp: number; streak: number }) {
  const c = useTheme();
  const { level, into, needed, progress } = levelFromXp(totalXp);
  const tier = tierForLevel(level);
  const next = nextTier(level);
  const colors = TIER_COLORS[tier.id] ?? [c.accentStart, c.accentEnd];

  return (
    <Surface tint={alpha(colors[0], 0.16)} padded={false}>
      <View style={{ padding: space.xl, gap: space.xl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xl }}>
          <View>
            <View style={{ position: 'absolute', top: 18, left: 18, right: 18, bottom: 18, borderRadius: 999, overflow: 'hidden', opacity: 0.35 }}>
              <LinearGradient colors={[alpha(colors[0], 0.6), 'transparent']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={{ flex: 1 }} />
            </View>
            <ProgressRing progress={progress} size={132} stroke={11} colors={colors}>
              <AppText variant="labelSmall" color="onSurfaceVariant">
                Level
              </AppText>
              <AppText variant="hero" style={{ fontSize: 52, lineHeight: 56 }}>
                {level}
              </AppText>
            </ProgressRing>
          </View>
          <View style={{ flex: 1, gap: space.md }}>
            <Pill label={`${tier.name} tier`} color={colors[0]} icon="shield" />
            <View style={{ gap: space.xxs }}>
              <AppText variant="number">
                {into.toLocaleString()}
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  {' '}
                  / {needed.toLocaleString()} XP
                </AppText>
              </AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                {(needed - into).toLocaleString()} XP to level {level + 1}
              </AppText>
            </View>
            <Pill label={streakLabel(streak)} color={c.tertiary} icon="flame" />
          </View>
        </View>
        {next ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: c.hairline }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: (TIER_COLORS[next.id] ?? colors)[0] }} />
            <AppText variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1 }}>
              Next tier: <AppText variant="bodySmall" style={{ color: (TIER_COLORS[next.id] ?? colors)[0], fontWeight: '700' }}>{next.name}</AppText> at level {next.minLevel}
            </AppText>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              {next.minLevel - level} LV
            </AppText>
          </View>
        ) : null}
      </View>
    </Surface>
  );
}
