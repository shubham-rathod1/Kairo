import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { PhotoChip, PhotoHero } from '@/components/section';
import { heroPhoto } from '@/lib/photos';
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
 * as dots, and a bar to the next level. On a sunrise photo by day and a moonlit one at night; gold marks the streak and XP.
 */
export function StatusCard({ totalXp, streak, activeDays = [] }: { name?: string; totalXp: number; streak: number; activeDays?: string[] }) {
  const c = useTheme();
  const { level, into, needed, progress } = levelFromXp(totalXp);
  const tier = tierForLevel(level);
  const next = nextTier(level);
  const fg = c.onPhoto;
  const muted = alpha(c.onPhoto, 0.78);
  const track = alpha(c.onPhoto, 0.24);

  return (
    <PhotoHero
      source={heroPhoto()}
      height={240}
      top={
        <>
          <PhotoChip icon={<Icon name="shield" size={14} color={fg} />} label={`${tier.name} hunter`} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: c.accent }} accessible accessibilityLabel={`${streak} day streak`}>
            <Icon name="flame" size={16} color={c.onAccent} />
            <AppText variant="label" style={{ color: c.onAccent, fontWeight: '700' }}>
              {streak}
            </AppText>
          </View>
        </>
      }>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
          <AppText variant="label" style={{ color: muted, fontWeight: '500' }}>
            Level
          </AppText>
          <AppText variant="hero" style={{ color: fg, fontSize: 56, lineHeight: 60 }}>
            {level}
          </AppText>
        </View>
        <View style={{ alignItems: 'flex-end', gap: space.xs, paddingBottom: space.sm }}>
          <AppText variant="bodySmall" style={{ color: muted }}>
            {streak} day streak
          </AppText>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {lastSeven(activeDays).map((d) => (
              <View
                key={d.key}
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: d.lit ? c.accent : 'transparent',
                  borderWidth: d.lit ? 0 : 1.5,
                  borderColor: d.today ? c.accent : track,
                }}
              />
            ))}
          </View>
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: track, overflow: 'hidden' }}>
          <View style={{ width: `${Math.max(3, Math.round(progress * 100))}%`, height: 6, borderRadius: 3, backgroundColor: c.accent }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
          <AppText variant="bodySmall" style={{ color: muted }}>
            <AppText variant="bodySmall" style={{ color: fg, fontWeight: '700' }}>
              {into.toLocaleString()}
            </AppText>{' '}
            / {needed.toLocaleString()} XP
          </AppText>
          {next ? (
            <AppText variant="bodySmall" style={{ color: muted }}>
              {next.name} hunter at Lv {next.minLevel}
            </AppText>
          ) : null}
        </View>
      </View>
    </PhotoHero>
  );
}
