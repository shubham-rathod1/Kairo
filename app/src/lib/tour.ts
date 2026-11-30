/**
 * First-run guide: the coach-mark steps on Quests and the one-time hints on the other tabs.
 * Pure and import-free so it runs under `node --test` (see test/tour.test.ts).
 */

/** What a step spotlights. "tabs" is the native bottom bar, which can't be measured, so it is drawn from insets. */
export type TourTarget = 'level' | 'today' | 'quest' | 'journal' | 'tabs' | 'next';

export type TourStep = { target: TourTarget; title: string; body: string };

export const TOUR_STEPS: TourStep[] = [
  { target: 'level', title: 'Your level', body: 'Every quest gives XP. Climb from Ember to Mythic.' },
  { target: 'today', title: 'Today', body: "Clear today's quests to keep your streak." },
  { target: 'quest', title: 'Your quests', body: 'Tap the circle to tick it. Tap the row to log it. Long-press to set an alarm.' },
  { target: 'journal', title: 'Your AI journal', body: 'Talk for a minute each evening. Kairo reads your day back.' },
  { target: 'tabs', title: 'Where you log', body: 'Train, Fuel and Wealth are where you log. Status is your character.' },
  { target: 'next', title: "You're set", body: 'Start with your Next move.' },
];

/**
 * The step to show after `from` (-1 to start): the next one whose target is on screen.
 * The tab bar is always there. Returns null when the tour is over.
 */
export function stepAfter(from: number, available: (t: TourTarget) => boolean, steps: TourStep[] = TOUR_STEPS): number | null {
  for (let i = from + 1; i < steps.length; i++) {
    const t = steps[i]!.target;
    if (t === 'tabs' || available(t)) return i;
  }
  return null;
}

export type HintTab = 'train' | 'fuel' | 'wealth' | 'status';

export const TAB_HINTS: Record<HintTab, string> = {
  train: 'Start a workout from the card at the top. Your split shows what is next.',
  fuel: 'Log meals to hit your protein target. Tap the glasses for water.',
  wealth: 'Add every expense with Add transaction. Tap an entry to edit or delete it.',
  status: 'Your stats grow from the quests you clear. Settings are behind the gear.',
};

/** Where the tooltip goes: under the spotlight when it sits in the top half, otherwise above it. */
export function tooltipPlacement(rect: { y: number; height: number }, screenHeight: number): 'below' | 'above' {
  return rect.y + rect.height / 2 < screenHeight / 2 ? 'below' : 'above';
}
