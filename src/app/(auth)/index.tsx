import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { ProgressRing } from '@/components/progress-ring';
import { Glow } from '@/components/screen';
import { STAT_COLORS, TIER_COLORS, radius, space, useTheme } from '@/theme';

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
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Glow color={c.accentStart} height={560} />
      <View style={{ flex: 1, paddingTop: insets.top + space.xl, paddingBottom: Math.max(insets.bottom, space.lg), paddingHorizontal: space.xl, justifyContent: 'space-between' }}>
        <View style={{ flex: 1, justifyContent: 'center', gap: space.xxl }}>
          <Animated.View entering={FadeIn.duration(700)} style={{ alignSelf: 'center' }}>
            <ProgressRing progress={0.72} size={168} stroke={10} colors={TIER_COLORS.storm!}>
              <View style={{ width: 84, height: 84, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' }}>
                <LinearGradient colors={[c.accentStart, c.accentEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
                <Icon name="bolt" size={48} color="#0A0A12" />
              </View>
            </ProgressRing>
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(150).duration(500)} style={{ gap: space.md, alignItems: 'center' }}>
            <AppText variant="hero" style={{ letterSpacing: 6 }}>
              KAIRO
            </AppText>
            <AppText variant="body" color="onSurfaceVariant" style={{ textAlign: 'center', maxWidth: 320 }}>
              Turn your life into a level-up. Daily quests for your body, mind and money, built around the dream you are chasing.
            </AppText>
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(300).duration(500)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' }}>
            {PILLARS.map((p) => (
              <View key={p.label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 4, paddingRight: space.md, height: 36, borderRadius: radius.full, backgroundColor: c.surfaceContainer, borderWidth: 1, borderColor: c.hairline }}>
                <IconTile icon={p.icon} color={p.color} size={28} />
                <AppText variant="label" color="onSurface" style={{ fontWeight: '600' }}>
                  {p.label}
                </AppText>
              </View>
            ))}
          </Animated.View>
        </View>
        <View style={{ gap: space.sm }}>
          <Button label="Start your climb" icon="forward" fullWidth onPress={() => router.push('/sign-up')} />
          <Button label="I already have an account" variant="text" fullWidth onPress={() => router.push('/sign-in')} />
        </View>
      </View>
    </View>
  );
}
