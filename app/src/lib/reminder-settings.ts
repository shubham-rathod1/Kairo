/** Reminder ids, defaults and the repair of saved settings. Pure, so it can be tested without the store. */
export type ReminderId = 'morning' | 'workout' | 'meals' | 'streak' | 'money' | 'goodMorning' | 'goodEvening' | 'bedtime';
export type Reminder = { on: boolean; minutes: number };

export const DEFAULT_REMINDERS: Record<ReminderId, Reminder> = {
  morning: { on: true, minutes: 7 * 60 + 30 },
  workout: { on: true, minutes: 18 * 60 },
  meals: { on: true, minutes: 13 * 60 },
  streak: { on: true, minutes: 21 * 60 },
  money: { on: true, minutes: 19 * 60 },
  // Friendly time-of-day check-ins. Good morning sits before Daily quests so they do not land together.
  goodMorning: { on: true, minutes: 7 * 60 },
  goodEvening: { on: true, minutes: 20 * 60 },
  bedtime: { on: true, minutes: 22 * 60 + 30 },
};

/** Settings saved by an older build lack the newer reminders: fill each missing one from the defaults. */
export function withDefaultItems(items: Partial<Record<ReminderId, Reminder>> | undefined): Record<ReminderId, Reminder> {
  const out = { ...DEFAULT_REMINDERS };
  for (const id of Object.keys(DEFAULT_REMINDERS) as ReminderId[]) {
    const it = items?.[id];
    if (it && typeof it.on === 'boolean' && Number.isFinite(it.minutes)) out[id] = { on: it.on, minutes: ((Math.round(it.minutes) % 1440) + 1440) % 1440 };
  }
  return out;
}

