import { api } from '@/lib/api';
import { categoryTotals, type TxnLike } from '@/lib/ledger';

/** Mirror of kairo-api/src/ask/ask.ts. */
export type AskTopic = 'train' | 'fuel' | 'wealth';
export const ASK_MAX_CHARS = 200;

export type AskReply =
  | { status: 'answer'; answer: string; tips: string[] }
  | { status: 'refused'; answer: string; reason: string }
  | { status: 'support' }
  | { status: 'unavailable'; reason: string };

export type AskQuota = { limit: number; used: number; remaining: number };

export type Spending = { month: string; currency: string; income: number; saveTarget: number; txns: TxnLike[] };

/** One question to Ask Kairo. Wealth also sends this month's totals (no notes), like the spending check. */
export async function askKairo(topic: AskTopic, question: string, spending?: Spending) {
  const now = new Date();
  return api<{ reply: AskReply; quota: AskQuota; tier: 'trial' | 'pro' | 'free' }>('/v1/ask', {
    method: 'POST',
    json: {
      topic,
      question: question.trim().slice(0, ASK_MAX_CHARS),
      spending:
        topic === 'wealth' && spending
          ? {
              month: spending.month,
              currency: spending.currency,
              income: spending.income,
              saveTarget: spending.saveTarget,
              dayOfMonth: now.getDate(),
              daysInMonth: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
              categories: categoryTotals(spending.txns).slice(0, 20),
            }
          : undefined,
    },
  });
}

/** Starter questions per tab, so people see what Ask Kairo is for. */
export const STARTERS: Record<AskTopic, string[]> = {
  train: ['How many rest days do I need?', 'What should I do on a low-energy day?', 'How do I make workouts a habit?'],
  fuel: ['Easy protein ideas for my diet?', 'What is a good snack after training?', 'How do I stop late-night snacking?'],
  wealth: ['Where can I cut spending this month?', 'How do I stick to my saving target?', 'What is an emergency fund?'],
};
