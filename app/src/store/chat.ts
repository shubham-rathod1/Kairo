import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ChatReply } from '@/lib/chat';
import { kvStorage } from '@/lib/kv';
import { dayKey } from '@/lib/progress';

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  /** assistant only: what the reply changed in the app, and whether it was undone. */
  done?: string[];
  undone?: boolean;
  /** assistant only: kind of reply; refused and support turns are not sent back as history. */
  status?: ChatReply['status'];
};

type ChatState = {
  day: string;
  messages: ChatMessage[];
  add: (m: Omit<ChatMessage, 'id'>) => string;
  patch: (id: string, p: Partial<ChatMessage>) => void;
  clear: () => void;
};

/** Today's conversation with Kairo. Kept on the phone only, and starts fresh each day. */
export const useChat = create<ChatState>()(
  persist(
    (set, get) => ({
      day: dayKey(),
      messages: [],
      add: (m) => {
        const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const fresh = get().day !== dayKey();
        set({ day: dayKey(), messages: [...(fresh ? [] : get().messages), { ...m, id }].slice(-60) });
        return id;
      },
      patch: (id, p) => set({ messages: get().messages.map((m) => (m.id === id ? { ...m, ...p } : m)) }),
      clear: () => set({ day: dayKey(), messages: [] }),
    }),
    { name: 'kairo-chat', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);

/** The conversation as the server should see it: today's, without turned-away exchanges. */
export function historyOf(messages: ChatMessage[]) {
  const out: { role: 'user' | 'assistant'; text: string }[] = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]!;
    const next = messages[i + 1];
    if (m.role === 'user' && next?.role === 'assistant' && next.status !== 'answer') {
      i++;
      continue;
    }
    if (m.role === 'assistant' && m.status !== 'answer') continue;
    out.push({ role: m.role, text: m.text });
  }
  return out;
}
