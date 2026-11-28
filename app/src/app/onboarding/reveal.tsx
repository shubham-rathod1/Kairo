import { Redirect } from 'expo-router';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { IconTile, Pill, Row, StatTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Glow } from '@/components/screen';
import { Section, Surface } from '@/components/section';
import { STAT_META } from '@/lib/progress';
import { useGame } from '@/store/game';
import { STAT_COLORS, TIER_COLORS, alpha, space, useTheme } from '@/theme';

/** One-time moment, so it earns an entrance animation. */
export default function Reveal() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const profile = useGame((s) => s.profile);
  const plan = useGame((s) => s.plan);
  const finishIntro = useGame((s) => s.finishIntro);
  if (!profile || !plan) return <Redirect href="/onboarding/identity" />;
  const ember = TIER_COLORS.ember!;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Glow color={ember[0]} height={480} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.xxl, paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.xl }}>
        <Animated.View entering={FadeIn.duration(600)} style={{ gap: space.md, paddingHorizontal: space.xs }}>
          <Pill label="Path unlocked" color={ember[0]} icon="spark" />
          <AppText variant="displaySmall">{profile.name}, your climb starts at Ember.</AppText>
          <AppText color="onSurfaceVariant">{plan.summary}</AppText>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(150).duration(450)}>
          <Surface tint={alpha(c.secondary, 0.12)}>
            <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
              <IconTile icon="mic" color={c.secondary} size={44} />
              <View style={{ flex: 1, gap: space.xxs }}>
                <AppText variant="title">Your AI journal</AppText>
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  Every evening, talk to Kairo for a minute. It reads your day back and suggests tomorrow&apos;s quests. Free for your first 7 days, then with Kairo Pro.
                </AppText>
              </View>
            </View>
          </Surface>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(250).duration(450)}>
          <Row>
            <StatTile label="Train" value={`${plan.training.daysPerWeek}x`} hint="days a week" icon="train" color={STAT_COLORS.strength} />
            <StatTile label="Save" value={`${plan.money.saveTargetPct}%`} hint="of income" icon="savings" color={STAT_COLORS.wealth} />
            <StatTile label="Protein" value={plan.diet.dailyProteinG ? `${plan.diet.dailyProteinG}` : '—'} hint={plan.diet.dailyProteinG ? 'g a day' : 'set later'} icon="fuel" color={STAT_COLORS.vitality} />
          </Row>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(450).duration(450)}>
          <Section title="Your first quests">
            <Surface padded={false}>
              {plan.quests.slice(0, 5).map((q, i) => (
                <View key={q.title} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                  <IconTile icon={STAT_META[q.stat].icon} color={STAT_COLORS[q.stat]} size={36} />
                  <AppText variant="titleSmall" style={{ flex: 1 }}>
                    {q.title}
                  </AppText>
                  <AppText variant="labelSmall" color="tertiary">
                    +{q.xp} XP
                  </AppText>
                </View>
              ))}
            </Surface>
          </Section>
        </Animated.View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: Math.max(insets.bottom, space.lg), paddingTop: space.md }}>
        <Button label="Enter Kairo" icon="forward" fullWidth onPress={finishIntro} />
      </View>
    </View>
  );
}
