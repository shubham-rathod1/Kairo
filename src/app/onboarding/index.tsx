import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

const PILLARS: { icon: IconName; label: string }[] = [
  { icon: 'shield', label: 'Habits' },
  { icon: 'train', label: 'Training' },
  { icon: 'fuel', label: 'Diet' },
  { icon: 'wallet', label: 'Money' },
  { icon: 'flag', label: 'Dreams' },
];

export default function Welcome() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + space.xl, paddingBottom: Math.max(insets.bottom, space.lg), paddingHorizontal: space.xl, justifyContent: 'space-between' }}>
      <View style={{ gap: space.xl, flex: 1, justifyContent: 'center' }}>
        <View style={{ width: 64, height: 64, borderRadius: radius.lg, backgroundColor: c.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="bolt" size={36} color={c.onPrimaryContainer} />
        </View>
        <View style={{ gap: space.md }}>
          <AppText variant="displayLarge">KAIRO</AppText>
          <AppText variant="title" color="onSurfaceVariant">
            Turn your life into a level-up. Daily quests for your body, mind and money, built around the dream you are chasing.
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {PILLARS.map((p) => (
            <View key={p.label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, height: 32, borderRadius: radius.sm, backgroundColor: c.surfaceContainerHigh }}>
              <Icon name={p.icon} size={16} color={c.secondary} />
              <AppText variant="label" color="onSurfaceVariant">
                {p.label}
              </AppText>
            </View>
          ))}
        </View>
      </View>
      <View style={{ gap: space.md }}>
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
          Six quick questions. About two minutes.
        </AppText>
        <Button label="Begin" icon="forward" fullWidth onPress={() => router.push('/onboarding/identity')} />
      </View>
    </View>
  );
}
