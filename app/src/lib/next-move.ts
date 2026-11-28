/**
 * The one thing to do next, shown at the top of Quests. Simple rules, pure and import-free (types only)
 * so it runs under `node --test` (see test/next-move.test.ts).
 */
import type { LoggerRoute } from './quests';

export type MoveQuest = { id: string; title: string; xp: number; done: boolean; logger: LoggerRoute | null };

export type MoveAction = { label: string; route: LoggerRoute } | { label: string; questId: string };

/** cleared: every daily quest is done, so the card celebrates instead of asking. */
export type NextMove = { title: string; body: string; action: MoveAction | null; cleared?: boolean };

export type MoveInput = {
  /** Local hour, 0-23. */
  hour: number;
  /** Today's split day, or null when the plan has no split. */
  training: { name: string; rest: boolean } | null;
  workedOutToday: boolean;
  journaledToday: boolean;
  /** Today's daily quests in list order. */
  daily: MoveQuest[];
};

const LABEL: Record<LoggerRoute, string> = {
  '/log-workout': 'Log workout',
  '/log-meal': 'Log a meal',
  '/log-money': 'Log an expense',
  '/journal/new': 'Talk about your day',
};

export function nextMove({ hour, training, workedOutToday, journaledToday, daily }: MoveInput): NextMove {
  if (training && !training.rest && !workedOutToday && hour >= 17) {
    return { title: `Log today's ${training.name}`, body: 'Train, then log the session. It clears the training quest.', action: { label: 'Log workout', route: '/log-workout' } };
  }
  if (hour >= 20 && !journaledToday) {
    return { title: 'Talk about your day', body: 'A minute is enough. Kairo reads it back and suggests quests for tomorrow.', action: { label: 'Open journal', route: '/journal/new' } };
  }
  const open = daily.find((q) => !q.done);
  if (open) {
    return open.logger
      ? { title: open.title, body: `+${open.xp} XP. Log it and the quest clears itself.`, action: { label: LABEL[open.logger], route: open.logger } }
      : { title: open.title, body: `+${open.xp} XP. Tick it off once it's done.`, action: { label: 'Mark done', questId: open.id } };
  }
  const body = daily.length ? 'Every daily quest is done. New ones open tomorrow, so keep the streak going.' : 'No daily quests today. New ones open tomorrow.';
  return {
    title: daily.length ? 'Day cleared' : 'Nothing due today',
    cleared: true,
    body: journaledToday ? body : `${body} Close the day with a short journal entry.`,
    action: journaledToday ? null : { label: 'Talk about your day', route: '/journal/new' },
  };
}
