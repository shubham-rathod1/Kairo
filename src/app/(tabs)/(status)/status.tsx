import { Alert, ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Section, Surface } from '@/components/section';
import { XpBar } from '@/components/xp-bar';
import { STAT_META, STATS, TIERS, levelFromXp, statLevel } from '@/lib/progress';
import { useGame } from '@/store/game';
import { space, useTheme } from '@/theme';

export default function StatusScreen() {
  const c = useTheme();
  const statXp = useGame((s) => s.statXp);
  const totalXp = useGame((s) => s.totalXp);
  const reset = useGame((s) => s.reset);
  const { level } = levelFromXp(totalXp);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl, paddingBottom: space.xxxl }}>
      <Section title="Stats">
        <Surface padded={false}>
          {STATS.map((stat, i) => {
            const s = statLevel(statXp[stat]);
            return (
              <View key={stat} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderTopWidth: i ? 1 : 0, borderTopColor: c.outlineVariant }}>
                <Icon name={STAT_META[stat].icon} size={22} color={c.secondary} />
                <View style={{ flex: 1, gap: space.sm }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText variant="titleSmall">{STAT_META[stat].label}</AppText>
                    <AppText variant="labelSmall" color="onSurfaceVariant">
                      LV {s.level}
                    </AppText>
                  </View>
                  <XpBar progress={s.progress} height={6} />
                </View>
              </View>
            );
          })}
        </Surface>
      </Section>

      <Section title="Tiers">
        <Surface padded={false}>
          {TIERS.map((t, i) => {
            const reached = level >= t.minLevel;
            return (
              <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, minHeight: 56, borderTopWidth: i ? 1 : 0, borderTopColor: c.outlineVariant }}>
                <Icon name={reached ? 'trophy' : 'circle'} size={22} color={reached ? c.tertiary : c.outline} />
                <AppText variant="titleSmall" color={reached ? 'onSurface' : 'onSurfaceVariant'} style={{ flex: 1 }}>
                  {t.name}
                </AppText>
                <AppText variant="label" color="onSurfaceVariant">
                  LV {t.minLevel}
                </AppText>
              </View>
            );
          })}
        </Surface>
      </Section>

      <Button
        label="Redo my plan"
        variant="text"
        icon="refresh"
        onPress={() =>
          Alert.alert('Redo your plan?', 'Your level, XP and streak will reset. This cannot be undone.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Reset', style: 'destructive', onPress: reset },
          ])
        }
      />
    </ScrollView>
  );
}
