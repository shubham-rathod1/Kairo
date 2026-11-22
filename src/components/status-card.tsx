import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { XpBar } from '@/components/xp-bar';
import { levelFromXp, nextTier, tierForLevel } from '@/lib/progress';
import { radius, space, useTheme } from '@/theme';

/** Player summary: level, tier, XP to next level and streak. */
export function StatusCard({ name, totalXp, streak }: { name: string; totalXp: number; streak: number }) {
  const c = useTheme();
  const { level, into, needed, progress } = levelFromXp(totalXp);
  const tier = tierForLevel(level);
  const next = nextTier(level);

  return (
    <View style={{ backgroundColor: c.primaryContainer, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.xl, gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <View style={{ gap: space.xs, flex: 1 }}>
          <AppText variant="labelSmall" color="onPrimaryContainer" style={{ opacity: 0.8 }}>
            {tier.name} tier
          </AppText>
          <AppText variant="title" color="onPrimaryContainer" numberOfLines={1}>
            {name}
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, height: 32, borderRadius: radius.full, backgroundColor: c.tertiaryContainer }}>
          <Icon name="flame" size={18} color={c.onTertiaryContainer} />
          <AppText variant="label" color="onTertiaryContainer">
            {streak} day{streak === 1 ? '' : 's'}
          </AppText>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
        <AppText variant="labelSmall" color="onPrimaryContainer">
          LV
        </AppText>
        <AppText variant="displayLarge" color="onPrimaryContainer">
          {level}
        </AppText>
      </View>
      <View style={{ gap: space.sm }}>
        <XpBar progress={progress} height={10} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <AppText variant="bodySmall" color="onPrimaryContainer">
            {into} / {needed} XP
          </AppText>
          {next ? (
            <AppText variant="bodySmall" color="onPrimaryContainer" style={{ opacity: 0.8 }}>
              {next.name} at LV {next.minLevel}
            </AppText>
          ) : null}
        </View>
      </View>
    </View>
  );
}
