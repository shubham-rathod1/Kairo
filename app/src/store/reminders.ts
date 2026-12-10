import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/persist-storage';
import { withDefaultItems, DEFAULT_REMINDERS, type Reminder, type ReminderId } from '@/lib/reminder-settings';
import { DEFAULT_ALARM_TONE, DEFAULT_REMINDER_TONE, toneOf, type ToneId } from '@/lib/tones';

export { DEFAULT_REMINDERS, withDefaultItems, type Reminder, type ReminderId };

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
  /** Sound for daily reminders and bill alerts. */
  tone: ToneId;
  /** Sound for alarms set on single quests. */
  alarmTone: ToneId;
  setTone: (tone: ToneId) => void;
  setAlarmTone: (tone: ToneId) => void;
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
      tone: DEFAULT_REMINDER_TONE,
      alarmTone: DEFAULT_ALARM_TONE,
      setTone: (tone) => set({ tone }),
      setAlarmTone: (alarmTone) => set({ alarmTone }),
    }),
    {
      name: 'kairo-reminders',
      storage: persistStorage(),
      version: 1,
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<RemindersState>;
        return { ...current, ...s, items: withDefaultItems(s.items), tone: toneOf(s.tone, DEFAULT_REMINDER_TONE).id, alarmTone: toneOf(s.alarmTone, DEFAULT_ALARM_TONE).id };
      },
    },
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
