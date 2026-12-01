import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { ProgressRing } from '@/components/progress-ring';
import { WELCOME as W, alpha, radius, space } from '@/theme';

const PILLARS: { icon: IconName; label: string }[] = [
  { icon: 'shield', label: 'Habits' },
  { icon: 'train', label: 'Training' },
  { icon: 'fuel', label: 'Diet' },
  { icon: 'wallet', label: 'Money' },
  { icon: 'flag', label: 'Dreams' },
];

/** Frosted white on the purple: cards, chips and the secondary button. */
const GLASS = alpha(W.white, 0.12);
const GLASS_LINE = alpha(W.white, 0.2);
const SOFT = alpha(W.white, 0.8);

/** The first screen, in the Royal Purple, White and Sunglow Gold palette (same in light and dark mode). */

export default function Welcome() {
  const insets = useSafeAreaInsets();
  // Short phones get a smaller ring so the AI journal card and the buttons both fit without overlap.
  const compact = useWindowDimensions().height < 760;
  const ring = compact ? 112 : 168;
  return (
    <View style={{ flex: 1, backgroundColor: W.purple }}>
      <StatusBar style="light" />
      <LinearGradient colors={[W.purpleLight, W.purple, W.purpleDeep]} locations={[0, 0.45, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      {/* A soft gold glow behind the ring, like light through the purple. */}
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', alpha(W.gold, 0.3), 'transparent']}
        locations={[0, 0.45, 1]}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 480 }}
      />
      <View style={{ flex: 1, paddingTop: insets.top + space.xl, paddingBottom: Math.max(insets.bottom, space.lg), paddingHorizontal: space.xl, justifyContent: 'space-between' }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: compact ? space.xl : space.xxl, paddingBottom: space.lg }} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeIn.duration(700)} style={{ alignSelf: 'center' }}>
            <ProgressRing progress={0.72} size={ring} stroke={compact ? 8 : 10} colors={[W.gold, W.goldLight]} track={alpha(W.white, 0.16)}>
              <View style={{ width: ring / 2, height: ring / 2, borderRadius: ring / 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' }}>
                <LinearGradient colors={[W.goldLight, W.gold]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
                <View style={{ zIndex: 1 }}>
                  <Icon name="bolt" size={ring * 0.29} color={W.ink} />
                </View>
              </View>
            </ProgressRing>
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(150).duration(500)} style={{ gap: space.md, alignItems: 'center' }}>
            <AppText variant="hero" style={{ letterSpacing: 6, color: W.white }}>
              KAIRO
            </AppText>
            <AppText variant="body" style={{ textAlign: 'center', maxWidth: 320, color: SOFT }}>
              Your AI journal for levelling up. Talk about your day and Kairo reads it back, alongside daily quests for your body, mind and money built around your dream.
            </AppText>
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(300).duration(500)} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.lg, borderRadius: radius.lg, backgroundColor: GLASS, borderWidth: 1, borderColor: GLASS_LINE, borderCurve: 'continuous' }}>
            <IconTile icon="mic" color={W.gold} size={40} filled />
            <View style={{ flex: 1, gap: space.xxs }}>
              <AppText variant="titleSmall" style={{ color: W.white }}>
                Talk to Kairo every evening
              </AppText>
              <AppText variant="bodySmall" style={{ color: SOFT }}>
                Speak or type for a minute. Kairo’s AI reads it and gives you a short summary, your mood and quest ideas for tomorrow. Free for your first 7 days, then with Kairo Pro.
              </AppText>
            </View>
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(450).duration(500)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' }}>
            {PILLARS.map((p) => (
              <View key={p.label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 4, paddingRight: space.md, height: 36, borderRadius: radius.full, backgroundColor: GLASS, borderWidth: 1, borderColor: GLASS_LINE }}>
                <IconTile icon={p.icon} color={W.gold} size={28} />
                <AppText variant="label" style={{ fontWeight: '600', color: W.white }}>
                  {p.label}
                </AppText>
              </View>
            ))}
          </Animated.View>
        </ScrollView>
        <View style={{ gap: space.sm }}>
          <Button label="Start your climb" fullWidth onPress={() => router.push('/sign-up')} tone={{ bg: W.gold, fg: W.ink }} />
          <Button label="I already have an account" fullWidth onPress={() => router.push('/sign-in')} tone={{ bg: GLASS, fg: W.white }} />
        </View>
      </View>
    </View>
  );
}
