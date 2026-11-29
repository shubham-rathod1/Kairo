import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { FlameLine } from '@/components/flame';
import { ProgressRing } from '@/components/progress-ring';
import { Surface } from '@/components/section';
import { XpBar } from '@/components/xp-bar';
import type { Flame } from '@/lib/hunt';
import { rankTitle } from '@/lib/hunt';
import { levelFromXp, nextTier, tierForLevel } from '@/lib/progress';
import { TIER_COLORS, alpha, space, useTheme } from '@/theme';

/** Hero: the hunter's rank, a tier-coloured level ring, the streak flame and the climb to the next rank. */
export function StatusCard({ totalXp, flame }: { totalXp: number; flame: Flame }) {
  const c = useTheme();
  const { level, into, needed, progress } = levelFromXp(totalXp);
  const tier = tierForLevel(level);
  const next = nextTier(level);
  const colors = TIER_COLORS[tier.id] ?? [c.accentStart, c.accentEnd];
  const nextColors = next ? (TIER_COLORS[next.id] ?? colors) : colors;
  // How far through this rank, by level, so the climb to the next one is visible.
  const rankProgress = next ? (level - tier.minLevel + progress) / (next.minLevel - tier.minLevel) : 1;

  return (
    <Surface tint={alpha(colors[0], 0.16)} padded={false}>
      <View style={{ padding: space.xl, gap: space.xl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xl }}>
          <View>
            <View style={{ position: 'absolute', top: 18, left: 18, right: 18, bottom: 18, borderRadius: 999, overflow: 'hidden', opacity: 0.35 }}>
              <LinearGradient colors={[alpha(colors[0], 0.6), 'transparent']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={{ flex: 1 }} />
            </View>
            <ProgressRing progress={progress} size={124} stroke={10} colors={colors}>
              <AppText variant="labelSmall" color="onSurfaceVariant">
                Level
              </AppText>
              <AppText variant="hero" style={{ fontSize: 50, lineHeight: 54 }}>
                {level}
              </AppText>
            </ProgressRing>
          </View>
          <View style={{ flex: 1, gap: space.md }}>
            <View style={{ gap: space.xxs }}>
              <AppText variant="labelSmall" style={{ color: colors[0] }}>
                {rankTitle(tier.id)}
              </AppText>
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
            <FlameLine flame={flame} />
          </View>
        </View>
        {next ? (
          <View style={{ gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: c.hairline }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                Next rank: <AppText variant="bodySmall" style={{ color: nextColors[0], fontWeight: '700' }}>{rankTitle(next.id)}</AppText>
              </AppText>
              <AppText variant="labelSmall" color="onSurfaceVariant">
                LV {next.minLevel}
              </AppText>
            </View>
            <XpBar progress={rankProgress} height={6} colors={[colors[0], nextColors[0]]} />
          </View>
        ) : null}
      </View>
    </Surface>
  );
}
