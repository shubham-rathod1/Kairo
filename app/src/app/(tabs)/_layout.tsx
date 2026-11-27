import AppTabs from '@/components/app-tabs';
import { NotificationRouter } from '@/components/notification-router';

/** Quests is home: land there after sign-in and on cold start. */
export const unstable_settings = { initialRouteName: '(quests)' };

export default function TabsLayout() {
  return (
    <>
      <NotificationRouter />
      <AppTabs />
    </>
  );
}
