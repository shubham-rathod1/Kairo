import AppTabs from '@/components/app-tabs';

/** Quests is home: land there after sign-in and on cold start. */
export const unstable_settings = { initialRouteName: '(quests)' };

export default function TabsLayout() {
  return <AppTabs />;
}
