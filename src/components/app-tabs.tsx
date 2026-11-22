import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { useTheme } from '@/theme';

/** Platform tab bar: Material 3 navigation bar on Android, UITabBar on iOS. */
export default function AppTabs() {
  const c = useTheme();
  return (
    <NativeTabs
      backgroundColor={c.surfaceContainer}
      indicatorColor={c.secondaryContainer}
      iconColor={{ default: c.onSurfaceVariant, selected: c.onSecondaryContainer }}
      labelStyle={{ default: { color: c.onSurfaceVariant }, selected: { color: c.onSurface } }}>
      <NativeTabs.Trigger name="(quests)">
        <NativeTabs.Trigger.Label>Quests</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="bolt.fill" md="bolt" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(train)">
        <NativeTabs.Trigger.Label>Train</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="dumbbell.fill" md="fitness_center" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(fuel)">
        <NativeTabs.Trigger.Label>Fuel</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="fork.knife" md="restaurant" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(wealth)">
        <NativeTabs.Trigger.Label>Wealth</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" md="trending_up" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(status)">
        <NativeTabs.Trigger.Label>Status</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="shield.fill" md="shield" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
