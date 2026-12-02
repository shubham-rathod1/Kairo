/**
 * Per-quest alarms: which notifications to schedule for the next days. Pure and import-free so it
 * runs under `node --test` (see test/quest-alarms.test.ts).
 */

/** Same rule as onDay in quest-days.ts (Monday is bit 0), inlined so this file stays import-free for node --test. */
const onDay = (mask: number | undefined, d: Date) => mask == null || (mask & 127) === 0 || (mask & (1 << ((d.getDay() + 6) % 7))) !== 0;

/** Minutes before the quest's time that the alert rings. */
export type Lead = 0 | 5 | 10 | 15 | 30 | 60;
/** `on`: the quest has a time. `alert: false` shows the time on the quest without ringing (older records ring). */
export type QuestAlarm = { on: boolean; /** minutes after midnight */ minutes: number; lead: Lead; alert?: boolean };
export type PlannedAlarm = { questId: string; date: Date; title: string; body: string };

type AlarmQuest = { id: string; title: string; xp: number; cadence: 'daily' | 'weekly'; days?: number };

/**
 * One alarm per quest per day for the next `days` days, `lead` minutes before its time. Today's alarm is
 * skipped once the quest is done (weekly quests: once done this week), and nothing is planned in the past.
 */
export function planQuestAlarms(
  alarms: Record<string, QuestAlarm>,
  quests: AlarmQuest[],
  isDone: (q: AlarmQuest, day: Date) => boolean,
  now: Date,
  days = 7,
): PlannedAlarm[] {
  const out: PlannedAlarm[] = [];
  for (const q of quests) {
    const a = alarms[q.id];
    if (!a?.on || a.alert === false) continue;
    for (let d = 0; d < days; d++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, a.minutes - a.lead);
      if (at.getTime() <= now.getTime() + 30_000) continue;
      if (q.cadence === 'daily' && !onDay(q.days, day)) continue;
      if (isDone(q, day)) continue;
      out.push({
        questId: q.id,
        date: at,
        title: a.lead ? `In ${leadLabel(a.lead)}: ${q.title}` : q.title,
        body: `Quest time. +${q.xp} XP when you tick it off.`,
      });
    }
  }
  return out.sort((x, y) => x.date.getTime() - y.date.getTime());
}

/** "7:30 am" for minutes after midnight. */
export function clock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  // 12-hour with a.m./p.m., the same as the time picker shows.
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** "15 min" or "1 hr" for an alert's lead time. */
export const leadLabel = (lead: number) => (lead >= 60 && lead % 60 === 0 ? `${lead / 60} hr` : `${lead} min`);
