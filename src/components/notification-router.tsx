import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

const ROUTES = ['/', '/train', '/fuel', '/wealth'] as const;

/** Opens the screen a tapped reminder points at. */
export function NotificationRouter() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    const target = ROUTES.find((r) => r === url);
    if (target) router.navigate(target);
  }, [response]);
  return null;
}
