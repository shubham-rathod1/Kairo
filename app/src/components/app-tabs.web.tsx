import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { radius, space, useTheme } from '@/theme';

/** Web preview only: a bottom bar that mimics the Material 3 navigation bar. */
/** Order matters: the first trigger is the default tab. */
const TABS: { name: string; href: '/' | '/train' | '/fuel' | '/wealth' | '/status'; label: string; icon: IconName }[] = [
  { name: '(quests)', href: '/', label: 'Quests', icon: 'bolt' },
  { name: '(train)', href: '/train', label: 'Train', icon: 'train' },
  { name: '(fuel)', href: '/fuel', label: 'Fuel', icon: 'fuel' },
  { name: '(wealth)', href: '/wealth', label: 'Wealth', icon: 'wealth' },
  { name: '(status)', href: '/status', label: 'Status', icon: 'shield' },
];

export default function AppTabs() {
  const c = useTheme();
  return (
    <Tabs style={{ flex: 1 }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList style={{ flexDirection: 'row', backgroundColor: c.surfaceContainerLow, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: c.hairline }}>
        {TABS.map((t) => (
          <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
            <TabButton label={t.label} icon={t.icon} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

function TabButton({ isFocused, label, icon, ...props }: TabTriggerSlotProps & { label: string; icon: IconName }) {
  const c = useTheme();
  return (
    <Pressable {...props} style={{ flex: 1, alignItems: 'center', gap: space.xs }}>
      <View style={{ width: 64, height: 32, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: isFocused ? c.primaryContainer : 'transparent' }}>
        <Icon name={icon} color={isFocused ? c.onPrimaryContainer : c.onSurfaceVariant} />
      </View>
      <AppText variant="label" style={{ fontSize: 12 }} color={isFocused ? 'onSurface' : 'onSurfaceVariant'}>
        {label}
      </AppText>
    </Pressable>
  );
}
