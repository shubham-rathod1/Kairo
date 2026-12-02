import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/lib/kv';

export type ReminderId = 'morning' | 'workout' | 'meals' | 'streak' | 'money';
export type Reminder = { on: boolean; minutes: number };

/** Per-device notification settings (not synced: each phone decides its own alerts). */
type RemindersState = {
  enabled: boolean;
  /** the Quests screen nudge to turn reminders on was dismissed */
  promptDismissed: boolean;
  /** When "Not now" was tapped. The card comes back once, 3 days later. */
  promptDismissedAt?: number;
  promptFinal?: boolean;
  /** final: the user declined twice, or Android blocked notifications. */
  dismissPrompt: (final?: boolean) => void;
  items: Record<ReminderId, Reminder>;
  setEnabled: (on: boolean) => void;
  setItem: (id: ReminderId, patch: Partial<Reminder>) => void;
};

export const DEFAULT_REMINDERS: Record<ReminderId, Reminder> = {
  morning: { on: true, minutes: 7 * 60 + 30 },
  workout: { on: true, minutes: 18 * 60 },
  meals: { on: true, minutes: 13 * 60 },
  streak: { on: true, minutes: 21 * 60 },
  money: { on: true, minutes: 19 * 60 },
};

export const useReminders = create<RemindersState>()(
  persist(
    (set, get) => ({
      enabled: false,
      promptDismissed: false,
      dismissPrompt: (final) => set({ promptDismissed: true, promptDismissedAt: Date.now(), promptFinal: final || get().promptDismissed }),
      items: DEFAULT_REMINDERS,
      setEnabled: (enabled) => set({ enabled }),
      setItem: (id, patch) => set({ items: { ...get().items, [id]: { ...get().items[id], ...patch } } }),
    }),
    { name: 'kairo-reminders', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);

export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** Ask again 3 days after the first "Not now"; never after a second one. */
export const PROMPT_AGAIN_MS = 3 * 86_400_000;
export function showReminderPrompt(s: Pick<RemindersState, 'enabled' | 'promptDismissed' | 'promptDismissedAt' | 'promptFinal'>, now = Date.now()): boolean {
  if (s.enabled) return false;
  if (!s.promptDismissed) return true;
  return !s.promptFinal && s.promptDismissedAt != null && now - s.promptDismissedAt > PROMPT_AGAIN_MS;
}
