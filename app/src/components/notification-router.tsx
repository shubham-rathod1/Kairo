import { router } from 'expo-router';
import { useEffect } from 'react';

import { payBill } from '@/lib/bill-actions';
import { QUESTS_HREF } from '@/lib/nav';
import { dayKey } from '@/lib/progress';
import { useGame } from '@/store/game';
import { useLogs } from '@/store/logs';
import { BILL_PAY_ACTION } from '@/lib/reminders';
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
      const data = r.notification.request.content.data;
      const target = ROUTES.find((x) => x === data?.url);
      if (target) router.navigate(target === '/' ? QUESTS_HREF : target);
      // "Mark paid" on a bill reminder: tick it for that month (a bill whose amount changes opens the logger).
      // Only for this month's bill: a late nudge from last month just opens Wealth.
      if (r.actionIdentifier === BILL_PAY_ACTION && typeof data?.billId === 'string' && data.billMonth === dayKey().slice(0, 7)) {
        const billId = data.billId;
        // Opened from a closed app: wait until the saved data has loaded, so the tick is not lost.
        let tries = 0;
        const go = () => {
          if (useGame.persist.hasHydrated() && useLogs.persist.hasHydrated()) payBill(billId);
          else if (tries++ < 50) setTimeout(go, 100);
        };
        setTimeout(go, 300);
        Notifications.dismissNotificationAsync(r.notification.request.identifier).catch(() => {});
      }
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
  return null;
}
