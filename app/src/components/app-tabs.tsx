import { usePathname } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { QUESTS_HREF } from '@/lib/nav';
import { space, useIsDark, useTheme } from '@/theme';

/** Height of the floating bar, and the gap under it. Screens pad by TAB_BAR_SPACE + the bottom inset. */
export const TAB_BAR_HEIGHT = 72;
export const TAB_BAR_GAP = space.xs;
export const TAB_BAR_SPACE = TAB_BAR_HEIGHT + TAB_BAR_GAP + space.xxl;
/** The selected tab's background: a true circle (equal sides, radius half the side). */
const PILL = 40;

/**
 * Order matters: the first trigger is the default tab. `path` is what the screen shows in the URL;
 * `href` is what the trigger resolves. Quests' path is `/`, which is also the signed-out Welcome screen
 * ((auth)/index), so its trigger names the group: with plain `/` the tab bar could not find the
 * Quests tab, dropped it, and fell back to the first other tab (Fuel) after a modal closed.
 */
const TABS: { name: string; href: typeof QUESTS_HREF | '/train' | '/fuel' | '/wealth' | '/status'; path: string; label: string; icon: IconName }[] = [
  { name: '(quests)', href: QUESTS_HREF, path: '/', label: 'Quests', icon: 'bolt' },
  { name: '(train)', href: '/train', path: '/train', label: 'Train', icon: 'train' },
  { name: '(fuel)', href: '/fuel', path: '/fuel', label: 'Fuel', icon: 'bowl' },
  { name: '(wealth)', href: '/wealth', path: '/wealth', label: 'Wealth', icon: 'savings' },
  { name: '(status)', href: '/status', path: '/status', label: 'Status', icon: 'trophy' },
];
const ROOTS = new Set<string>(TABS.map((t) => t.path));

/**
 * Floating bottom nav: a rounded bar that sits above the content, inset from the edges.
 * The active tab gets a soft circle behind its icon. It shows only on the five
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
          bottom: Math.max(insets.bottom, space.xs) + TAB_BAR_GAP,
          height: TAB_BAR_HEIGHT,
          paddingHorizontal: space.xs,
          borderRadius: 26,
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: dark ? c.surfaceContainerHigh : c.surfaceContainer,
          borderWidth: dark ? 1 : 0,
          borderColor: c.hairline,
          ...(Platform.OS === 'web'
            ? { boxShadow: '0 12px 32px rgba(90,40,15,0.12)' }
            : { shadowColor: '#15181C', shadowOpacity: dark ? 0.4 : 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10 }),
        }}>
        {TABS.map((t) => (
          <TabTrigger key={t.name} name={t.name} href={t.href} resetOnFocus asChild>
            <TabButton label={t.label} icon={t.icon} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

function TabButton({ isFocused, label, icon, ...props }: TabTriggerSlotProps & { label: string; icon: IconName }) {
  const c = useTheme();
  const on = !!isFocused;
  return (
    <Pressable {...props} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', gap: space.xxs }}>
      <View style={{ width: PILL, height: PILL, borderRadius: PILL / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accentSoft : 'transparent' }}>
        <Icon name={icon} size={22} weight={on ? 'fill' : 'regular'} color={on ? c.accentText : c.onSurfaceVariant} />
      </View>
      <AppText variant="label" style={{ fontSize: 11, fontWeight: on ? '600' : '500' }} color={on ? 'onSurface' : 'onSurfaceVariant'}>
        {label}
      </AppText>
    </Pressable>
  );
}
