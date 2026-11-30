import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Pill } from '@/components/bits';
import { ProgressRing } from '@/components/progress-ring';
import { Surface } from '@/components/section';
import { levelFromXp, nextTier, streakLabel, tierForLevel } from '@/lib/progress';
import { TIER_COLORS, alpha, space, useTheme } from '@/theme';

/** Hero, kept compact so the quests stay near the top: tier ring with the level, tier + streak pills, XP to next level and next tier on one line. */
export function StatusCard({ totalXp, streak }: { name: string; totalXp: number; streak: number }) {
  const c = useTheme();
  const { level, into, needed, progress } = levelFromXp(totalXp);
  const tier = tierForLevel(level);
  const next = nextTier(level);
  const colors = TIER_COLORS[tier.id] ?? [c.accentStart, c.accentEnd];

  return (
    <Surface tint={alpha(colors[0], 0.16)} padded={false}>
      <View style={{ padding: space.lg, gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View>
            <View style={{ position: 'absolute', top: 12, left: 12, right: 12, bottom: 12, borderRadius: 999, overflow: 'hidden', opacity: 0.35 }}>
              <LinearGradient colors={[alpha(colors[0], 0.6), 'transparent']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={{ flex: 1 }} />
            </View>
            <ProgressRing progress={progress} size={92} stroke={8} colors={colors}>
              <AppText variant="labelSmall" color="onSurfaceVariant" style={{ fontSize: 10, lineHeight: 12 }}>
                Level
              </AppText>
              <AppText variant="displaySmall">{level}</AppText>
            </ProgressRing>
          </View>
          <View style={{ flex: 1, gap: space.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              <Pill label={tier.name} color={colors[0]} icon="shield" />
              <Pill label={streakLabel(streak)} color={c.tertiary} icon="flame" />
            </View>
            <AppText variant="number">
              {into.toLocaleString()}
              <AppText variant="bodySmall" color="onSurfaceVariant">
                {' '}
                / {needed.toLocaleString()} XP
              </AppText>
            </AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {(needed - into).toLocaleString()} XP to level {level + 1}
              {next ? (
                <>
                  {' · '}
                  <AppText variant="bodySmall" style={{ color: (TIER_COLORS[next.id] ?? colors)[0], fontWeight: '700' }}>
                    {next.name}
                  </AppText>
                  {` at ${next.minLevel}`}
                </>
              ) : null}
            </AppText>
          </View>
        </View>
      </View>
    </Surface>
  );
}
