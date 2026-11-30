import { usePathname } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { space, useIsDark, useTheme } from '@/theme';

/** Height of the floating bar, and the gap under it. Screens pad by TAB_BAR_SPACE + the bottom inset. */
export const TAB_BAR_HEIGHT = 72;
export const TAB_BAR_GAP = space.md;
export const TAB_BAR_SPACE = TAB_BAR_HEIGHT + TAB_BAR_GAP + space.xxl;

/** Order matters: the first trigger is the default tab. */
const TABS: { name: string; href: '/' | '/train' | '/fuel' | '/wealth' | '/status'; label: string; icon: IconName }[] = [
  { name: '(quests)', href: '/', label: 'Quests', icon: 'bolt' },
  { name: '(train)', href: '/train', label: 'Train', icon: 'train' },
  { name: '(fuel)', href: '/fuel', label: 'Fuel', icon: 'fuel' },
  { name: '(wealth)', href: '/wealth', label: 'Wealth', icon: 'wealth' },
  { name: '(status)', href: '/status', label: 'Status', icon: 'shield' },
];
const ROOTS = new Set<string>(TABS.map((t) => t.href));

/**
 * Floating bottom nav: a rounded bar that sits above the content, inset from the edges.
 * The active tab gets a soft rounded square behind its icon. It shows only on the five
 * tab roots, so forms pushed inside a tab keep the whole screen.
 */
export default function AppTabs() {
  const c = useTheme();
  const dark = useIsDark();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const show = ROOTS.has(pathname);
  return (
    <Tabs style={{ flex: 1 }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList
        style={{
          display: show ? 'flex' : 'none',
          position: 'absolute',
          left: space.lg,
          right: space.lg,
          bottom: Math.max(insets.bottom, space.sm) + TAB_BAR_GAP,
          height: TAB_BAR_HEIGHT,
          paddingHorizontal: space.xs,
          borderRadius: 26,
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: dark ? c.surfaceContainerHigh : '#FFFFFF',
          borderWidth: dark ? 1 : 0,
          borderColor: c.hairline,
          ...(Platform.OS === 'web'
            ? { boxShadow: '0 12px 32px rgba(90,40,15,0.12)' }
            : { shadowColor: '#5A280F', shadowOpacity: dark ? 0.4 : 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10 }),
        }}>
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
  const dark = useIsDark();
  const on = !!isFocused;
  return (
    <Pressable {...props} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', gap: space.xxs }}>
      <View style={{ width: 40, height: 34, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (dark ? c.onSurface : c.primaryContainer) : 'transparent' }}>
        <Icon name={icon} size={22} color={on ? c.primary : c.onSurfaceVariant} />
      </View>
      <AppText variant="label" style={{ fontSize: 11, fontWeight: on ? '600' : '500' }} color={on ? (dark ? 'onSurface' : 'primary') : 'onSurfaceVariant'}>
        {label}
      </AppText>
    </Pressable>
  );
}
