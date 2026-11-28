import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { ProgressRing } from '@/components/progress-ring';
import { Glow } from '@/components/screen';
import { INK, STAT_COLORS, TIER_COLORS, radius, space, useTheme } from '@/theme';

const PILLARS: { icon: IconName; label: string; color: string }[] = [
  { icon: 'shield', label: 'Habits', color: STAT_COLORS.discipline },
  { icon: 'train', label: 'Training', color: STAT_COLORS.strength },
  { icon: 'fuel', label: 'Diet', color: STAT_COLORS.vitality },
  { icon: 'wallet', label: 'Money', color: STAT_COLORS.wealth },
  { icon: 'flag', label: 'Dreams', color: STAT_COLORS.charisma },
];

export default function Welcome() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  // Short phones get a smaller ring so the AI journal card and the buttons both fit without overlap.
  const compact = useWindowDimensions().height < 760;
  const ring = compact ? 112 : 168;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Glow color={c.accentStart} height={560} />
      <View style={{ flex: 1, paddingTop: insets.top + space.xl, paddingBottom: Math.max(insets.bottom, space.lg), paddingHorizontal: space.xl, justifyContent: 'space-between' }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: compact ? space.xl : space.xxl, paddingBottom: space.lg }} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeIn.duration(700)} style={{ alignSelf: 'center' }}>
            <ProgressRing progress={0.72} size={ring} stroke={compact ? 8 : 10} colors={TIER_COLORS.storm!}>
              <View style={{ width: ring / 2, height: ring / 2, borderRadius: ring / 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' }}>
                <LinearGradient colors={[c.accentStart, c.accentEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
                <Icon name="bolt" size={ring * 0.29} color={INK} />
              </View>
            </ProgressRing>
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(150).duration(500)} style={{ gap: space.md, alignItems: 'center' }}>
            <AppText variant="hero" style={{ letterSpacing: 6 }}>
              KAIRO
            </AppText>
            <AppText variant="body" color="onSurfaceVariant" style={{ textAlign: 'center', maxWidth: 320 }}>
              Your AI journal for levelling up. Talk about your day and Kairo reads it back, alongside daily quests for your body, mind and money built around your dream.
            </AppText>
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(300).duration(500)} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.lg, borderRadius: radius.lg, backgroundColor: c.surfaceContainer, borderWidth: 1, borderColor: c.hairline, borderCurve: 'continuous' }}>
            <IconTile icon="mic" color={c.secondary} size={40} />
            <View style={{ flex: 1, gap: space.xxs }}>
              <AppText variant="titleSmall">Talk to Kairo every evening</AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                Speak or type for a minute. Kairo’s AI reads it and gives you a short summary, your mood and quest ideas for tomorrow. Free for your first 7 days, then with Kairo Pro.
              </AppText>
            </View>
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(450).duration(500)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' }}>
            {PILLARS.map((p) => (
              <View key={p.label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 4, paddingRight: space.md, height: 36, borderRadius: radius.full, backgroundColor: c.surfaceContainer, borderWidth: 1, borderColor: c.hairline }}>
                <IconTile icon={p.icon} color={p.color} size={28} />
                <AppText variant="label" color="onSurface" style={{ fontWeight: '600' }}>
                  {p.label}
                </AppText>
              </View>
            ))}
          </Animated.View>
        </ScrollView>
        <View style={{ gap: space.sm }}>
          <Button label="Start your climb" icon="forward" fullWidth onPress={() => router.push('/sign-up')} />
          <Button label="I already have an account" variant="text" fullWidth onPress={() => router.push('/sign-in')} />
        </View>
      </View>
    </View>
  );
}
