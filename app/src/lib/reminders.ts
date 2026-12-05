import { AppState } from 'react-native';

import { planBillAlerts } from '@/lib/bills';
import { money } from '@/lib/format';
import { getNotifications } from '@/lib/notifications';
import { dayKey, levelFromXp, weekKey } from '@/lib/progress';
import { planQuestAlarms } from '@/lib/quest-alarms';
import { trainedDays } from '@/lib/quests';
import { periodAdds } from '@/lib/quest-edits';
import { useAuth } from '@/store/auth';
import { billsOf, periodKey, streak, useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { useQuestAlarms } from '@/store/quest-alarms';
import { useTrain, withUserTraining } from '@/store/train';
import { useReminders, type ReminderId } from '@/store/reminders';
import { NOTIFICATION_ACCENT } from '@/theme/accents';

const CHANNEL = 'reminders';
/** Quest alarms: their own channel at the highest importance, with vibration and Kairo's tone. Android
 * fixes a channel's sound when it is first made, so a new sound needs a new channel id. */
const ALARM_CHANNEL = 'quest-alarms-v1';
const ALARM_SOUND = 'kairo_alarm.wav';
/** Notification category whose alerts carry a "Mark paid" button. */
export const BILL_CATEGORY = 'bill';
export const BILL_PAY_ACTION = 'pay';
/** Two weeks ahead: every app open rebuilds the list, so this is how long nudges last if the app stays closed. */
const DAYS_AHEAD = 14;
/** Morning reminders on these days ahead read as a gentle comeback. Opening the app pushes them out again. */
const COMEBACK_DAYS = new Set([3, 7, 13]);

/** Weekdays (0 = Sunday) we treat as training days for a given split length. */
const TRAINING_DAYS: Record<number, number[]> = {
  1: [3],
  2: [2, 5],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [0, 1, 2, 3, 4, 5, 6],
};

type Planned = { id: ReminderId; date: Date; title: string; body: string; url: string };

/**
 * Build the next week of one-off reminders from the current plan and today's progress.
 * One-off dates (not repeating rules) let us skip what's already done: no streak nag after
 * every quest is cleared, no meal nudge once protein is hit, no workout ping on rest days.
 */
export function planReminders(now = new Date()): Planned[] {
  const { items } = useReminders.getState();
  const game = useGame.getState();
  const logs = useLogs.getState();
  if (!game.plan) return [];

  const today = dayKey(now);
  const daily = game.quests.filter((q) => q.cadence === 'daily');
  const doneToday = daily.filter((q) => (game.done[periodKey(q)] ?? []).includes(q.id)).length;
  const left = daily.length - doneToday;
  const workouts = visible(logs.workouts);
  const trainedToday = workouts.some((w) => w.day === today);
  const proteinToday = visible(logs.meals)
    .filter((m) => m.day === today)
    .reduce((n, m) => n + m.proteinG, 0);
  const target = game.plan.diet.dailyProteinG;
  const split = withUserTraining(game.plan, useTrain.getState()).training.split;
  const trainingDays = TRAINING_DAYS[Math.min(7, split.length)] ?? [1, 3, 5];
  const xpToday = daily.reduce((n, q) => n + q.xp, 0);
  const { level } = levelFromXp(game.totalXp);
  const currentStreak = streak(game.activeDays);

  // Name each training day from the same next-split-day rule as the Train tab, one step per training day.
  let splitStep = trainedDays(workouts);
  const out: Planned[] = [];
  for (let d = 0; d < DAYS_AHEAD; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    const isToday = d === 0;
    const at = (id: ReminderId) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(items[id].minutes / 60), items[id].minutes % 60);
    const push = (p: Planned) => {
      if (items[p.id].on && p.date.getTime() > now.getTime() + 30_000) out.push(p);
    };

    if (COMEBACK_DAYS.has(d)) {
      push({ id: 'morning', date: at('morning'), title: 'Pick up where you left off', body: 'One quest today is enough to start a new streak. Two minutes.', url: '/' });
    } else {
      push({ id: 'morning', date: at('morning'), title: 'Your daily quests are up', body: `${daily.length} quests, ${xpToday} XP on the table. Level ${level} is waiting.`, url: '/' });
    }

    if (trainingDays.includes(day.getDay()) && !(isToday && trainedToday)) {
      const name = split[splitStep % split.length];
      splitStep++;
      push({ id: 'workout', date: at('workout'), title: name ? `Training day: ${name}` : 'Training day', body: 'Log it when you are done for +25 Strength XP.', url: '/train' });
    }

    if (!(isToday && target && proteinToday >= target)) {
      push({ id: 'meals', date: at('meals'), title: 'Fuel check', body: target ? `Log your meals to hit ${target} g of protein today.` : 'Log what you ate to keep your diet on track.', url: '/fuel' });
    }

    if (!(isToday && left === 0)) {
      const body = isToday
        ? `${left} quest${left === 1 ? '' : 's'} left today. ${currentStreak ? `Keep your ${currentStreak}-day streak alive.` : 'Start a streak tonight.'}`
        : 'Clear at least one quest before midnight to keep your streak.';
      push({ id: 'streak', date: at('streak'), title: 'Streak check', body, url: '/' });
    }

    if (day.getDay() === 0) {
      push({ id: 'money', date: at('money'), title: 'Weekly money review', body: 'Two minutes: check your spending against this month’s budget.', url: '/wealth' });
    }
  }
  return out;
}

let configured = false;

async function configure() {
  const Notifications = getNotifications();
  if (configured || !Notifications) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  await Notifications.setNotificationCategoryAsync(BILL_CATEGORY, [{ identifier: BILL_PAY_ACTION, buttonTitle: 'Mark paid', options: { opensAppToForeground: true } }]).catch(() => {});
  if (process.env.EXPO_OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders',
      description: 'Daily quests, training days, meals, streak and money reviews',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: NOTIFICATION_ACCENT,
    });
    await Notifications.setNotificationChannelAsync(ALARM_CHANNEL, {
      name: 'Quest alarms',
      description: 'Alarms you set on individual quests',
      importance: Notifications.AndroidImportance.MAX,
      sound: ALARM_SOUND,
      vibrationPattern: [0, 400, 250, 400, 250, 600],
      enableVibrate: true,
      lightColor: NOTIFICATION_ACCENT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: false,
    });
  }
}

/** Reminders the user set on fixed bills, skipping bills already paid for that month. */
export function plannedBillAlerts(now = new Date()) {
  const game = useGame.getState();
  const month = dayKey(now).slice(0, 7);
  const paid = new Set(
    visible(useLogs.getState().transactions)
      .filter((t) => t.billId && t.billMonth)
      .map((t) => `${t.billId}|${t.billMonth}`),
  );
  const fmt = money(game.profile?.currency ?? 'INR');
  return planBillAlerts(billsOf(game.moneySetup, month), (id, m) => paid.has(`${id}|${m}`), now, (n) => fmt.format(n));
}

/** Alarms the user set on individual quests, for the next week, skipping what is already done. */
export function plannedQuestAlarms(now = new Date()) {
  const game = useGame.getState();
  const { alarms } = useQuestAlarms.getState();
  // One-off quests (just today / this week) ring only in their own day or week.
  const oneOffs = periodAdds(game.periodEdits, { day: dayKey(now), week: weekKey(now) });
  const ids = new Set(oneOffs.map((q) => q.id));
  return planQuestAlarms(alarms, [...game.quests, ...oneOffs], (q, day) => {
    const key = q.cadence === 'weekly' ? weekKey(day) : dayKey(day);
    if (ids.has(q.id) && key !== (q.cadence === 'weekly' ? weekKey(now) : dayKey(now))) return true;
    // Taken off the list for just today (or this week): no alarm for it then either.
    return (game.done[key] ?? []).includes(q.id) || (game.periodEdits?.[key]?.hidden ?? []).includes(q.id);
  }, now);
}

/** Ask for notification permission. Returns whether we may post notifications. */
export async function requestReminderPermission(): Promise<boolean> {
  const Notifications = getNotifications();
  if (!Notifications) return false;
  await configure();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

let running: Promise<void> | null = null;
let again = false;
/** The alert list last scheduled in full, so an unchanged list is not scheduled again. */
let lastScheduled: string | null = null;

/** Replace every scheduled reminder with a fresh week built from current progress. */
export function rescheduleReminders(): Promise<void> {
  const Notifications = getNotifications();
  if (!Notifications) return Promise.resolve();
  // A change while a run is going (an edit right after a tick) runs once more afterwards, so the last state wins.
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      await configure();
      const signedIn = useAuth.getState().status === 'signedIn';
      const granted = signedIn && (await Notifications.getPermissionsAsync()).granted;
      type Job = Parameters<typeof Notifications.scheduleNotificationAsync>[0];
      const jobs: Job[] = [];
      if (granted) {
        // General reminders follow the Reminders switch; a quest alarm is on when the user set it on that quest.
        if (useReminders.getState().enabled) {
          for (const p of planReminders()) {
            jobs.push({
              content: { title: p.title, body: p.body, data: { url: p.url } },
              trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.date, channelId: CHANNEL },
            });
          }
        }
        // No exact-alarm permission (Play only allows it for alarm-clock apps): Android may ring these a few minutes late.
        for (const a of plannedQuestAlarms()) {
          jobs.push({
            content: { title: a.title, body: a.body, data: { url: '/' }, sound: ALARM_SOUND, priority: Notifications.AndroidNotificationPriority.MAX, vibrate: [0, 400, 250, 400, 250, 600] },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: a.date, channelId: ALARM_CHANNEL },
          });
        }
        // Bill reminders are set per bill, so like quest alarms they do not depend on the Reminders switch.
        for (const b of plannedBillAlerts()) {
          jobs.push({
            content: { title: b.title, body: b.body, data: { url: '/wealth', billId: b.billId, billMonth: b.month }, categoryIdentifier: BILL_CATEGORY },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: b.date, channelId: CHANNEL },
          });
        }
      }
      // Most changes (a meal, an expense) leave the alert list as it was. Rescheduling 50-100 alerts
      // one native call at a time after every save kept the phone busy right when the user moved on.
      const signature = JSON.stringify(jobs);
      if (signature === lastScheduled) return;
      lastScheduled = null;
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const job of jobs) await Notifications.scheduleNotificationAsync(job);
      lastScheduled = signature;
    } catch {
      // Scheduling is best effort; the next change or app open retries.
    } finally {
      running = null;
      if (again) {
        again = false;
        void rescheduleReminders();
      }
    }
  })();
  return running;
}

let started = false;

/** Keep reminders current: on launch, on foreground, and shortly after progress or settings change. */
export function startReminders() {
  if (started || !getNotifications()) return;
  started = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void rescheduleReminders(), 2000);
  };
  useReminders.subscribe(soon);
  useQuestAlarms.subscribe(soon);
  useLogs.subscribe(soon);
  useGame.subscribe((s, prev) => {
    // Ticks, a new plan, and renames or removals (an alarm's title, a quest off for today).
    if (s.done !== prev.done || s.plan !== prev.plan || s.quests !== prev.quests || s.periodEdits !== prev.periodEdits || s.moneySetup !== prev.moneySetup) soon();
  });
  useAuth.subscribe((s, prev) => {
    if (s.status !== prev.status) soon();
  });
  useTrain.subscribe((s, prev) => {
    if (s.split !== prev.split) soon();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') soon();
  });
  soon();
}
