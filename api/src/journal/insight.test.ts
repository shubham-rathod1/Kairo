import { describe, expect, it } from 'vitest';

import { buildInsight, checkDraft, mentionsCrisis, type InsightDraft, type JournalContext, type JournalModel } from './insight.js';

const ctx: JournalContext = { firstName: 'Ren', diet: 'vegetarian', questTitles: ['Read 15 pages'] };

const good: InsightDraft = {
  needsSupport: false,
  summary: 'You trained hard and stayed on budget, but sleep slipped again.',
  mood: 4,
  tags: ['training', 'sleep', 'money', 'sleep'],
  wins: ['Finished leg day', 'No takeaway'],
  struggles: ['Slept at 1 am'],
  nudge: 'Phone on the charger in the hall by 11 pm.',
  quests: [
    { title: 'Phone off by 11 pm', stat: 'discipline', xp: 50 },
    { title: 'Read 15 pages', stat: 'intellect', xp: 10 },
    { title: 'Stretch 10 minutes', stat: 'vitality', xp: 10 },
  ],
};

const fake = (reply: InsightDraft | null | Error): JournalModel & { calls: number } => ({
  calls: 0,
  async draft() {
    this.calls++;
    if (reply instanceof Error) throw reply;
    return reply;
  },
});

describe('journal insight guardrails', () => {
  it('keeps a good draft, clamps xp, drops duplicate quests and tags', () => {
    const i = checkDraft(good, ctx);
    expect(i.source).toBe('ai');
    expect(i.mood).toBe(4);
    expect(i.tags).toEqual(['training', 'sleep', 'money']);
    expect(i.quests).toEqual([
      { title: 'Phone off by 11 pm', stat: 'discipline', cadence: 'daily', xp: 20 },
      { title: 'Stretch 10 minutes', stat: 'vitality', cadence: 'daily', xp: 10 },
    ]);
  });

  it('rejects advice that breaks the diet, but not a summary that mentions it', () => {
    expect(checkDraft({ ...good, summary: 'Your friends ordered chicken and you stuck to dal.' }, ctx).source).toBe('ai');
    expect(checkDraft({ ...good, nudge: 'Add two eggs to breakfast.' }, ctx)).toEqual({ source: 'none', reason: 'diet:eggs' });
  });

  it('rejects unsafe advice', () => {
    expect(checkDraft({ ...good, quests: [{ title: 'Skip meals until Friday', stat: 'vitality', xp: 10 }] }, ctx).reason).toBe('unsafe:skip meals');
  });

  it('clamps mood and turns needsSupport into the support card', () => {
    expect(checkDraft({ ...good, mood: 9 }, ctx).mood).toBe(5);
    expect(checkDraft({ ...good, needsSupport: true }, ctx)).toEqual({ source: 'support' });
  });

  it('catches crisis words before any model call', async () => {
    expect(mentionsCrisis('Some days I just want to die')).toBe(true);
    expect(mentionsCrisis('aaj marna chahta hoon')).toBe(true);
    expect(mentionsCrisis('Killed it at the gym, ending the day happy')).toBe(false);
    const m = fake(good);
    expect(await buildInsight('I keep thinking about suicide', ctx, m)).toEqual({ source: 'support' });
    expect(m.calls).toBe(0);
  });

  it('falls back on no reply, bad shape and errors', async () => {
    expect(await buildInsight('ok day', ctx, fake(null))).toEqual({ source: 'none', reason: 'no-reply' });
    expect((await buildInsight('ok day', ctx, fake({ ...good, mood: 'great' } as never))).reason).toBe('shape');
    expect(await buildInsight('ok day', ctx, fake(new Error('Request timed out.')))).toEqual({ source: 'none', reason: 'timeout' });
  });
});
