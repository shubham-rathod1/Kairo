import { create } from 'zustand';

/** Whether the last request reached Kairo's server. Set by the API client; not persisted. */
export const useOnline = create<{ online: boolean; set: (online: boolean) => void }>()((set) => ({
  online: true,
  set: (online) => set((s) => (s.online === online ? s : { online })),
}));
