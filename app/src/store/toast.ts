import * as Haptics from 'expo-haptics';
import { create } from 'zustand';

/** `action`: one button on the toast, like Undo after a delete. */
export type ToastAction = { label: string; onPress: () => void };
export type ToastMessage = { id: number; text: string; xp?: number; action?: ToastAction };

type ToastState = {
  current: ToastMessage | null;
  /** Brief confirmation at the bottom of the screen, with "+N XP" when a quest cleared. */
  show: (text: string, xp?: number, ms?: number, action?: ToastAction) => void;
  hide: (id: number) => void;
};

let seq = 0;

export const useToast = create<ToastState>()((set, get) => ({
  current: null,
  show: (text, xp, ms = 2400, action) => {
    const id = ++seq;
    if (xp) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    set({ current: { id, text, xp, action } });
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

/** "Meal deleted · Undo": the toast stays a little longer so Undo can be reached. */
export function toastUndo(text: string, undo: () => void) {
  useToast.getState().show(text, undefined, 5000, { label: 'Undo', onPress: undo });
}
