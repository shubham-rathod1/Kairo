import { router } from 'expo-router';
import { useEffect } from 'react';

import { QUESTS_HREF } from '@/lib/nav';
import { getNotifications } from '@/lib/notifications';

const ROUTES = ['/', '/train', '/fuel', '/wealth', '/status'] as const;

/** Notifications already opened. The last response is kept by the OS, so a remount would replay it. */
const handled = new Set<string>();

/** Opens the screen a tapped reminder points at. */
export function NotificationRouter() {
  useEffect(() => {
    const Notifications = getNotifications();
    if (!Notifications) return;
    type Response = NonNullable<ReturnType<typeof Notifications.getLastNotificationResponse>>;
    const open = (r: Response) => {
      const id = `${r.notification.request.identifier}:${r.notification.date}`;
      if (handled.has(id)) return;
      handled.add(id);
      const target = ROUTES.find((x) => x === r.notification.request.content.data?.url);
      if (target) router.navigate(target === '/' ? QUESTS_HREF : target);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
  return null;
}
