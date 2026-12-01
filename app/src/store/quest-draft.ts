import { create } from 'zustand';

/** The picture picked on the picture screen, handed back to the open quest form. Not persisted. */
type QuestDraft = { image?: string; setImage: (image: string | undefined) => void };

export const useQuestDraft = create<QuestDraft>()((set) => ({ image: undefined, setImage: (image) => set({ image }) }));
