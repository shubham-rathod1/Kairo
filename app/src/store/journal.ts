import * as Crypto from 'expo-crypto';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { ApiError, api } from '@/lib/api';
import { JOURNAL_MAX, mergeJournal } from '@/lib/journal-merge';
import { persistStorage } from '@/lib/persist-storage';
import { MOOD_COLORS } from '@/theme/accents';
import type { Stat } from '@/lib/plan/types';
import { dayKey } from '@/lib/progress';

/** Mirror of kairo-api/src/journal/insight.ts `Insight`. */
export type Insight = {
  source: 'ai' | 'support' | 'none';
  reason?: string;
  summary?: string;
  mood?: number;
  tags?: string[];
  wins?: string[];
  struggles?: string[];
  nudge?: string;
  quests?: { title: string; stat: Stat; cadence: 'daily'; xp: number }[];
};

export type JournalEntry = {
  id: string;
  day: string;
  source: 'voice' | 'typed';
  text: string;
  mood: number | null;
  insight: Insight | null;
  createdAt: number;
  updatedAt: number;
  /** Written on this phone and not on the server yet. */
  pending?: boolean;
};

export type Quota = { limit: number; used: number; remaining: number; window: 'day' | 'week' | 'month'; resetsAt: string | null };
export type Tier = 'trial' | 'pro' | 'free';
export type AiUsage = { tier: Tier; available: boolean; reason?: string; quotas: { journal: Quota; coach: Quota } };

type SaveResponse = { entry: JournalEntry; quota: Quota; tier: Tier };

type JournalState = {
  entries: Record<string, JournalEntry>;
  /** Deleted here but the server has not confirmed yet. */
  deletions: string[];
  usage: AiUsage | null;
  save: (text: string, source: JournalEntry['source']) => Promise<JournalEntry>;
  /** Ask again for an insight that did not come through (error, timeout, offline). */
  retryInsight: (id: string) => Promise<JournalEntry | null>;
  /** Change an entry's words. Kairo reads it again if the words changed. */
  edit: (id: string, text: string) => Promise<JournalEntry | null>;
  remove: (id: string) => void;
  /** Push anything pending, then pull the latest entries and allowance. */
  refresh: () => Promise<void>;
  reset: () => void;
};

const PULL_LIMIT = 60;

const upsert = (entries: Record<string, JournalEntry>, e: JournalEntry) => ({ ...entries, [e.id]: e });

export const useJournal = create<JournalState>()(
  persist(
    (set, get) => {
      const push = async (e: JournalEntry, insight = true): Promise<JournalEntry> => {
        const res = await api<SaveResponse>('/v1/journal', { method: 'POST', json: { id: e.id, day: e.day, text: e.text, source: e.source, insight } });
        const usage = get().usage;
        set({
          entries: upsert(get().entries, res.entry),
          usage: usage ? { ...usage, tier: res.tier, quotas: { ...usage.quotas, journal: res.quota } } : usage,
        });
        return res.entry;
      };

      return {
        entries: {},
        deletions: [],
        usage: null,

        save: async (text, source) => {
          const now = Date.now();
          const local: JournalEntry = { id: Crypto.randomUUID(), day: dayKey(), source, text: text.trim().slice(0, JOURNAL_MAX), mood: null, insight: null, createdAt: now, updatedAt: now, pending: true };
          set({ entries: upsert(get().entries, local) });
          try {
            return await push(local);
          } catch (e) {
            if (e instanceof ApiError && e.code !== 'network' && e.status < 500) {
              // The server refused it (too long, empty): keep it on the phone, flagged, instead of losing it.
              set({ entries: upsert(get().entries, { ...local, insight: { source: 'none', reason: e.message } }) });
            }
            return get().entries[local.id]!;
          }
        },

        retryInsight: async (id) => {
          const e = get().entries[id];
          if (!e) return null;
          try {
            return await push(e);
          } catch {
            return null;
          }
        },

        edit: async (id, text) => {
          const e = get().entries[id];
          if (!e) return null;
          const changed: JournalEntry = { ...e, text: text.trim().slice(0, JOURNAL_MAX), updatedAt: Date.now(), pending: true };
          set({ entries: upsert(get().entries, changed) });
          try {
            return await push(changed);
          } catch {
            return get().entries[id] ?? null;
          }
        },

        remove: (id) => {
          const { [id]: gone, ...rest } = get().entries;
          set({ entries: rest, deletions: gone?.pending ? get().deletions : [...get().deletions, id] });
          void get().refresh();
        },

        refresh: async () => {
          try {
            for (const id of get().deletions) {
              try {
                await api(`/v1/journal/${encodeURIComponent(id)}`, { method: 'DELETE' });
              } catch (err) {
                // Offline: try again next time. Refused (already gone, bad id): nothing left to delete.
                if (err instanceof ApiError && (err.code === 'network' || err.status >= 500)) throw err;
              }
              set({ deletions: get().deletions.filter((d) => d !== id) });
            }
            for (const e of Object.values(get().entries).filter((x) => x.pending)) {
              try {
                await push(e);
              } catch (err) {
                // Offline: stop here. One entry the server refuses must not hold back the rest.
                if (err instanceof ApiError && err.code === 'network') throw err;
              }
            }
            const [{ entries }, usage] = await Promise.all([
              api<{ entries: JournalEntry[] }>(`/v1/journal?limit=${PULL_LIMIT}`),
              api<AiUsage>('/v1/ai/usage'),
            ]);
            set({ entries: mergeJournal(get().entries, entries, PULL_LIMIT, get().deletions), usage });
          } catch {
            // Offline: pending entries stay pending and go next time.
          }
        },

        reset: () => set({ entries: {}, deletions: [], usage: null }),
      };
    },
    { name: 'kairo-journal', storage: persistStorage(), version: 1 },
  ),
);

/** The quest every journaler gets: one entry a day, +10 Discipline. Added on the first entry. */
export const JOURNAL_QUEST = { title: 'Log your day', stat: 'discipline' as Stat, cadence: 'daily' as const, xp: 10 };

/** Newest first. */
export const sortedEntries = (entries: Record<string, JournalEntry>) =>
  Object.values(entries).sort((a, b) => (a.day === b.day ? b.createdAt - a.createdAt : a.day < b.day ? 1 : -1));

export const MOOD = [
  { label: 'Very low', color: MOOD_COLORS[0] },
  { label: 'Low', color: MOOD_COLORS[1] },
  { label: 'Okay', color: MOOD_COLORS[2] },
  { label: 'Good', color: MOOD_COLORS[3] },
  { label: 'Great', color: MOOD_COLORS[4] },
] as const;

export const moodOf = (n: number | null | undefined) => (n && n >= 1 && n <= 5 ? MOOD[n - 1] : null);

/** One line for why an entry has no AI insight, in the user's terms. */
export function noInsightText(i: Insight | null, usage: AiUsage | null, pending?: boolean): string {
  if (pending) return 'Saved on your phone. Kairo will read it when you are back online.';
  const reason = i?.reason ?? '';
  if (reason === 'subscription') return 'Saved. Your journal is free to keep. Kairo Pro adds the AI read-back: a summary, your mood and ideas for tomorrow.';
  if (reason === 'quota') {
    const q = usage?.quotas.journal;
    const when = q?.resetsAt ? new Date(q.resetsAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'tomorrow';
    return `That's today's ${q?.limit ?? 5} insights. More from ${when}.`;
  }
  if (reason === 'off' || reason === 'no-key' || reason === 'budget') return 'Insights are resting for now. Your entry is saved.';
  if (reason === 'timeout' || reason === 'error' || reason === 'no-reply') return "Kairo couldn't read this one just now.";
  // The server will not read back explicit language, typed or written by the model.
  if (reason.startsWith('explicit')) return "Saved. Kairo doesn't read back entries with explicit or abusive language, so there's no insight for this one.";
  if (reason && !reason.includes(':') && !['shape'].includes(reason)) return reason;
  return 'No insight for this one. Your entry is saved.';
}

/** Whether "Try again" makes sense for this entry. */
export const canRetry = (i: Insight | null, pending?: boolean) =>
  pending || (i?.source === 'none' && ['timeout', 'error', 'no-reply'].includes(i.reason ?? ''));
