import * as Haptics from 'expo-haptics';
import { create } from 'zustand';

export type ToastMessage = { id: number; text: string; xp?: number };

type ToastState = {
  current: ToastMessage | null;
  /** Brief confirmation at the bottom of the screen, with "+N XP" when a quest cleared. */
  show: (text: string, xp?: number, ms?: number) => void;
  hide: (id: number) => void;
};

let seq = 0;

export const useToast = create<ToastState>()((set, get) => ({
  current: null,
  show: (text, xp, ms = 2400) => {
    const id = ++seq;
    if (xp) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    set({ current: { id, text, xp } });
    setTimeout(() => get().hide(id), ms);
  },
  hide: (id) => {
    if (get().current?.id === id) set({ current: null });
  },
}));

/** Toast after saving a log: says what was saved and the XP if it cleared a quest. */
export function toastSaved(what: string, cleared: { xp: number } | null) {
  useToast.getState().show(cleared ? `${what} · quest cleared` : what, cleared?.xp);
}
