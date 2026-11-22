import { Redirect } from 'expo-router';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Section, Surface } from '@/components/section';
import { STAT_META } from '@/lib/progress';
import { useGame } from '@/store/game';
import { radius, space, useTheme } from '@/theme';

/** One-time moment, so it earns an entrance animation. */
export default function Reveal() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const profile = useGame((s) => s.profile);
  const plan = useGame((s) => s.plan);
  const finishIntro = useGame((s) => s.finishIntro);
  if (!profile || !plan) return <Redirect href="/onboarding/identity" />;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.xxl, paddingHorizontal: space.xl, paddingBottom: space.xxl, gap: space.xxl }}>
        <Animated.View entering={FadeIn.duration(500)} style={{ gap: space.md }}>
          <AppText variant="labelSmall" color="secondary">
            Path unlocked
          </AppText>
          <AppText variant="displaySmall">{profile.name}, your climb starts at Ember.</AppText>
          <AppText color="onSurfaceVariant">{plan.summary}</AppText>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(250).duration(400)}>
          <Section title="Your first quests">
            <Surface padded={false}>
              {plan.quests.slice(0, 5).map((q, i) => (
                <View key={q.title} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.outlineVariant }}>
                  <Icon name={STAT_META[q.stat].icon} size={20} color={c.secondary} />
                  <AppText style={{ flex: 1 }}>{q.title}</AppText>
                  <AppText variant="labelSmall" color="tertiary">
                    +{q.xp} XP
                  </AppText>
                </View>
              ))}
            </Surface>
          </Section>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(450).duration(400)} style={{ flexDirection: 'row', gap: space.sm }}>
          <Stat label="Training" value={`${plan.training.daysPerWeek}x / week`} />
          <Stat label="Save" value={`${plan.money.saveTargetPct}%`} />
          <Stat label="Protein" value={plan.diet.dailyProteinG ? `${plan.diet.dailyProteinG} g` : 'Set later'} />
        </Animated.View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: Math.max(insets.bottom, space.lg), paddingTop: space.md }}>
        <Button label="Enter Kairo" icon="forward" fullWidth onPress={finishIntro} />
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, padding: space.md, gap: space.xs, borderRadius: radius.md, backgroundColor: c.surfaceContainerLow }}>
      <AppText variant="labelSmall" color="onSurfaceVariant">
        {label}
      </AppText>
      <AppText variant="titleSmall">{value}</AppText>
    </View>
  );
}
