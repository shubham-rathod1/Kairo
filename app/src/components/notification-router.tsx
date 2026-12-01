import { router } from 'expo-router';
import { useEffect } from 'react';

import { QUESTS_HREF } from '@/lib/nav';
import { getNotifications } from '@/lib/notifications';

const ROUTES = ['/', '/train', '/fuel', '/wealth'] as const;

/** Opens the screen a tapped reminder points at. */
export function NotificationRouter() {
  useEffect(() => {
    const Notifications = getNotifications();
    if (!Notifications) return;
    const open = (url: unknown) => {
      const target = ROUTES.find((r) => r === url);
      if (target) router.navigate(target === '/' ? QUESTS_HREF : target);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last.notification.request.content.data?.url);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data?.url));
    return () => sub.remove();
  }, []);
  return null;
}
