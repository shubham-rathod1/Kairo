/**
 * Per-quest alarms: which notifications to schedule for the next days. Pure and import-free so it
 * runs under `node --test` (see test/quest-alarms.test.ts).
 */

export type Lead = 0 | 5 | 10;
export type QuestAlarm = { on: boolean; /** minutes after midnight */ minutes: number; lead: Lead };
export type PlannedAlarm = { questId: string; date: Date; title: string; body: string };

type AlarmQuest = { id: string; title: string; xp: number; cadence: 'daily' | 'weekly' };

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
    if (!a?.on) continue;
    for (let d = 0; d < days; d++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, a.minutes - a.lead);
      if (at.getTime() <= now.getTime() + 30_000) continue;
      if (isDone(q, day)) continue;
      out.push({
        questId: q.id,
        date: at,
        title: a.lead ? `In ${a.lead} min: ${q.title}` : q.title,
        body: `Quest time. +${q.xp} XP when you tick it off.`,
      });
    }
  }
  return out.sort((x, y) => x.date.getTime() - y.date.getTime());
}

/** "07:30" for minutes after midnight. */
export function clock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
