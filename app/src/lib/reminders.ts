import { AppState } from 'react-native';

import { planBillAlerts } from '@/lib/bills';
import { nudgeText } from '@/lib/daily-nudges';
import { money } from '@/lib/format';
import { getNotifications } from '@/lib/notifications';
import { dayKey, levelFromXp, weekKey } from '@/lib/progress';
import { planQuestAlarms } from '@/lib/quest-alarms';
import { alarmChannel, reminderChannel, toneOf, DEFAULT_ALARM_TONE, DEFAULT_REMINDER_TONE, type ToneId } from '@/lib/tones';
import { levelOf } from '@/lib/train/templates';
import { workoutOn } from '@/lib/train/week';
import { periodAdds } from '@/lib/quest-edits';
import { useAuth } from '@/store/auth';
import { billsOf, periodKey, streak, useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { useQuestAlarms } from '@/store/quest-alarms';
import { useTrain, weekRoutines } from '@/store/train';
import { useReminders, type ReminderId } from '@/store/reminders';
import { NOTIFICATION_ACCENT } from '@/theme/accents';

/** Reminders and bill alerts go to the channel of the chosen tone; quest alarms to their own louder
 * channel (highest importance, vibration) for their tone. See lib/tones for why each tone has a channel. */
const ALARM_VIBRATION = [0, 400, 250, 400, 250, 600];
/** Notification category whose alerts carry a "Mark paid" button. */
export const BILL_CATEGORY = 'bill';
export const BILL_PAY_ACTION = 'pay';
/** Two weeks ahead: every app open rebuilds the list, so this is how long nudges last if the app stays closed. */
const DAYS_AHEAD = 14;
/** Morning reminders on these days ahead read as a gentle comeback. Opening the app pushes them out again. */
const COMEBACK_DAYS = new Set([3, 7, 13]);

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
  const train = useTrain.getState();
  const week = weekRoutines(train, game.plan, train.level ?? levelOf(game.profile?.trainingLevel));
  const xpToday = daily.reduce((n, q) => n + q.xp, 0);
  const { level } = levelFromXp(game.totalXp);
  const currentStreak = streak(game.activeDays);

  // Training days are the weekdays the user gave their workouts (Train), named after that workout.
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

    const planned = workoutOn(week, day);
    if (planned && !(isToday && trainedToday)) {
      const name = planned.name;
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

    // Friendly check-ins. Today's evening and bedtime lines can use today's progress; later days stay general.
    const name = game.profile?.name;
    const nudge = (id: 'goodMorning' | 'goodEvening' | 'bedtime', url: string) =>
      push({ id, date: at(id), ...nudgeText(id, day, isToday ? { name, questsLeft: left, questsTotal: daily.length, trainedToday } : { name }), url });
    nudge('goodMorning', '/');
    nudge('goodEvening', '/');
    nudge('bedtime', '/');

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
}

/** Channels made in this run of the app. Only the chosen tones get a channel, so system settings stay short. */
const madeChannels = new Set<string>();

async function ensureChannels(tone: ToneId, alarmTone: ToneId) {
  const Notifications = getNotifications();
  if (!Notifications || process.env.EXPO_OS !== 'android') return;
  const r = toneOf(tone, DEFAULT_REMINDER_TONE);
  const rid = reminderChannel(r.id);
  if (!madeChannels.has(rid)) {
    await Notifications.setNotificationChannelAsync(rid, {
      name: r.id === 'system' ? 'Reminders' : `Reminders (${r.title})`,
      description: 'Good morning, daily quests, training days, meals, streak, bedtime and money reviews',
      importance: Notifications.AndroidImportance.HIGH,
      ...(r.file ? { sound: r.file } : {}),
      lightColor: NOTIFICATION_ACCENT,
    });
    madeChannels.add(rid);
  }
  const a = toneOf(alarmTone, DEFAULT_ALARM_TONE);
  const aid = alarmChannel(a.id);
  if (!madeChannels.has(aid)) {
    await Notifications.setNotificationChannelAsync(aid, {
      name: a.id === 'kairo' ? 'Quest alarms' : `Quest alarms (${a.title})`,
      description: 'Alarms you set on individual quests',
      importance: Notifications.AndroidImportance.MAX,
      ...(a.file ? { sound: a.file } : {}),
      vibrationPattern: ALARM_VIBRATION,
      enableVibrate: true,
      lightColor: NOTIFICATION_ACCENT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: false,
    });
    madeChannels.add(aid);
  }
}

/** Ring one sample reminder in a few seconds, so the user can hear a tone before keeping it. */
export async function previewTone(tone: ToneId, kind: 'reminder' | 'alarm'): Promise<boolean> {
  const Notifications = getNotifications();
  if (!Notifications) return false;
  await configure();
  if (!(await Notifications.getPermissionsAsync()).granted) return false;
  const { tone: rTone, alarmTone } = useReminders.getState();
  await ensureChannels(kind === 'reminder' ? tone : rTone, kind === 'alarm' ? tone : alarmTone);
  const t = toneOf(tone, kind === 'alarm' ? DEFAULT_ALARM_TONE : DEFAULT_REMINDER_TONE);
  await Notifications.scheduleNotificationAsync({
    content: { title: `${t.title}`, body: kind === 'alarm' ? 'This is how your quest alarms will sound.' : 'This is how your reminders will sound.', ...(t.file ? { sound: t.file } : {}) },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: kind === 'alarm' ? alarmChannel(t.id) : reminderChannel(t.id) },
  });
  return true;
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
      const settings = useReminders.getState();
      const rTone = toneOf(settings.tone, DEFAULT_REMINDER_TONE);
      const aTone = toneOf(settings.alarmTone, DEFAULT_ALARM_TONE);
      const channel = reminderChannel(rTone.id);
      const alarmCh = alarmChannel(aTone.id);
      const rSound = rTone.file ? { sound: rTone.file } : {};
      if (granted) {
        await ensureChannels(rTone.id, aTone.id);
        // General reminders follow the Reminders switch; a quest alarm is on when the user set it on that quest.
        if (settings.enabled) {
          for (const p of planReminders()) {
            jobs.push({
              content: { title: p.title, body: p.body, data: { url: p.url }, ...rSound },
              trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.date, channelId: channel },
            });
          }
        }
        // No exact-alarm permission (Play only allows it for alarm-clock apps): Android may ring these a few minutes late.
        for (const a of plannedQuestAlarms()) {
          jobs.push({
            content: { title: a.title, body: a.body, data: { url: '/' }, ...(aTone.file ? { sound: aTone.file } : {}), priority: Notifications.AndroidNotificationPriority.MAX, vibrate: ALARM_VIBRATION },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: a.date, channelId: alarmCh },
          });
        }
        // Bill reminders are set per bill, so like quest alarms they do not depend on the Reminders switch.
        for (const b of plannedBillAlerts()) {
          jobs.push({
            content: { title: b.title, body: b.body, data: { url: '/wealth', billId: b.billId, billMonth: b.month }, categoryIdentifier: BILL_CATEGORY, ...rSound },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: b.date, channelId: channel },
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
    if (s.split !== prev.split || s.routines !== prev.routines) soon();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') soon();
  });
  soon();
}
