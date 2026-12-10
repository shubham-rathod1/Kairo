/**
 * Friendly time-of-day reminders: Good morning, Good evening and a bedtime wind-down. Pure, so the
 * wording and the skip rules can be tested without the stores. Lines rotate by date so the same
 * message does not show two days running. Keep the wording global: no country, food or festival talk.
 */
export type NudgeId = 'goodMorning' | 'goodEvening' | 'bedtime';

export type NudgeContext = {
  /** First name, if the user gave one. */
  name?: string;
  /** Today only: daily quests still open and in total. Leave out for future days. */
  questsLeft?: number;
  questsTotal?: number;
  /** Today only: the user has already logged a workout. */
  trainedToday?: boolean;
};

const MORNING = [
  'New day, clean slate. Water first, then your first quest.',
  'Small wins early make the whole day easier. Pick one and start.',
  'Stretch, breathe, and take a look at today’s quests.',
  'You only need to beat yesterday. One quest gets the ball rolling.',
  'Fresh start. Open the curtains, drink some water, and go.',
  'Today counts. Two minutes on one quest is all it takes to begin.',
  'Rise and level up. Your quests are ready when you are.',
];

const EVENING = [
  'How did today go? Two minutes to log meals and spending keeps the picture honest.',
  'Slow down a little. A short walk or a few pages is a good way to close the day.',
  'Check in on today: what went well, and what is one thing to do better tomorrow?',
  'Evening check-in. Anything you did today that is not logged yet?',
  'Good time to prep for tomorrow: clothes, bag, and your first task.',
  'Take a breath. Whatever today was, you showed up. Log it and let it go.',
  'Wind the day down gently. A glass of water and a quick look at your quests.',
];

const BEDTIME = [
  'Screens down, lights low. Sleep is when today’s training turns into strength.',
  'Time to wind down. A steady bedtime is one of the easiest upgrades there is.',
  'Put the phone away soon. Tomorrow’s energy starts tonight.',
  'Lights low, mind quiet. A good night’s sleep is a quest too.',
  'Close the day. Same bedtime, better mornings.',
  'Your body recovers while you sleep. Give it the full night.',
  'Head to bed on time and tomorrow’s you will thank you.',
];

/** Days since 2000-01-01 in local time: the same index all day, a different one tomorrow. */
function dayIndex(day: Date): number {
  const local = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate());
  return Math.floor((local - Date.UTC(2000, 0, 1)) / 86_400_000);
}

function pick(lines: string[], day: Date): string {
  const n = lines.length;
  return lines[((dayIndex(day) % n) + n) % n]!;
}

function firstName(name?: string): string {
  return (name ?? '').trim().split(/\s+/)[0]?.slice(0, 24) ?? '';
}

export function nudgeText(id: NudgeId, day: Date, ctx: NudgeContext = {}): { title: string; body: string } {
  const who = firstName(ctx.name);
  const hi = (s: string) => (who ? `${s}, ${who}` : s);
  if (id === 'goodMorning') {
    return { title: hi('Good morning'), body: pick(MORNING, day) };
  }
  if (id === 'goodEvening') {
    const { questsLeft, questsTotal } = ctx;
    if (questsTotal && questsLeft === 0) {
      return { title: hi('Good evening'), body: 'Every quest cleared today. Nice work. Enjoy the rest of your evening.' };
    }
    return { title: hi('Good evening'), body: pick(EVENING, day) };
  }
  const body = ctx.trainedToday ? 'You trained today. Sleep is when the muscle gets built, so give it the full night.' : pick(BEDTIME, day);
  return { title: 'Time to wind down', body };
}

export const NUDGE_LINES = { goodMorning: MORNING, goodEvening: EVENING, bedtime: BEDTIME };
