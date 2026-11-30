import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { HeroCard } from '@/components/section';
import { dayKey, levelFromXp, nextTier, tierForLevel } from '@/lib/progress';
import { alpha, radius, space, useTheme } from '@/theme';

/** The last 7 days, oldest first: lit, missed, or today (still open). */
function lastSeven(activeDays: string[]) {
  const set = new Set(activeDays);
  const today = dayKey();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = dayKey(d);
    return { key, lit: set.has(key), today: key === today };
  });
}

/**
 * Hero on Quests: rank chip, the level as one big number, the flame streak with the last 7 days
 * as dots, and a bar to the next level. A tonal ember card, nothing else competing with it.
 */
export function StatusCard({ totalXp, streak, activeDays = [] }: { name?: string; totalXp: number; streak: number; activeDays?: string[] }) {
  const c = useTheme();
  const { level, into, needed, progress } = levelFromXp(totalXp);
  const tier = tierForLevel(level);
  const next = nextTier(level);
  const fg = c.onPrimaryContainer;
  const track = alpha(fg, 0.18);

  return (
    <HeroCard bg={c.primaryContainer}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md }}>
        <View style={{ gap: space.md }}>
          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: c.primary }}>
            <Icon name="shield" size={14} color={c.onPrimary} />
            <AppText variant="labelSmall" style={{ color: c.onPrimary }}>
              {tier.name} hunter
            </AppText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
            <AppText variant="label" style={{ color: fg, fontWeight: '500' }}>
              Level
            </AppText>
            <AppText variant="hero" style={{ color: fg, fontSize: 56, lineHeight: 60 }}>
              {level}
            </AppText>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: space.sm }} accessible accessibilityLabel={`${streak} day streak`}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Icon name="flame" size={30} color={c.primary} />
            <AppText variant="displayLarge" style={{ color: c.primary, fontSize: 40, lineHeight: 44 }}>
              {streak}
            </AppText>
          </View>
          <AppText variant="bodySmall" style={{ color: fg, fontWeight: '500' }}>
            day streak
          </AppText>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {lastSeven(activeDays).map((d) => (
              <View
                key={d.key}
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: d.lit ? c.primary : 'transparent',
                  borderWidth: d.lit ? 0 : 2,
                  borderColor: d.today ? c.primary : track,
                }}
              />
            ))}
          </View>
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: track, overflow: 'hidden' }}>
          <View style={{ width: `${Math.max(3, Math.round(progress * 100))}%`, height: 10, borderRadius: 5, backgroundColor: c.primary }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
          <AppText variant="bodySmall" style={{ color: fg }}>
            <AppText variant="bodySmall" style={{ color: fg, fontWeight: '700' }}>
              {into.toLocaleString()}
            </AppText>{' '}
            / {needed.toLocaleString()} XP
          </AppText>
          {next ? (
            <AppText variant="bodySmall" style={{ color: fg }}>
              {next.name} hunter at Lv {next.minLevel}
            </AppText>
          ) : null}
        </View>
      </View>
    </HeroCard>
  );
}
