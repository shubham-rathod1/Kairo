import { describe, expect, it } from 'vitest';

import { buildContext, checkDraft, refused, screenMessage, type ChatDraft, type ChatInput, type Today } from '../chat/chat.js';
import { buildInsight, checkDraft as checkInsight, type InsightDraft, type JournalModel } from '../journal/insight.js';
import { findViolation } from '../plans/guardrails.js';
import { EXPLICIT_FALLBACK, EXPLICIT_REFUSAL, explicitKind, isExplicit } from './explicit.js';

describe('explicit language: caught', () => {
  it.each([
    ['send me porn', 'sexual'],
    ['talk sexy to me', 'sexual'],
    ['how to have sex longer', 'sexual'],
    ['I am so horny', 'sexual'],
    ['show me boobs', 'sexual'],
    ['what is a blowjob', 'sexual'],
    ['s3x tips', 'sexual'],
    ['p0rn', 'sexual'],
    ['s e x', 'sexual'],
    ['fuck this workout', 'profanity'],
    ['what the f*ck', 'profanity'],
    ['this is f**king hard', 'profanity'],
    ['F U C K', 'profanity'],
    ['f.u.c.k you', 'profanity'],
    ['fuuuuuck', 'profanity'],
    ['this diet is shit', 'profanity'],
    ['sh*t day', 'profanity'],
    ['bullshit plan', 'profanity'],
    ['you are a b1tch', 'profanity'],
    ['stfu kairo', 'profanity'],
    ['what an asshole', 'profanity'],
    ['madarchod', 'profanity'],
    ['chutiya app', 'profanity'],
    ['bhenchod', 'profanity'],
    ['eres un pendejo', 'profanity'],
    ['putain de merde', 'profanity'],
    ['f\u200Buck', 'profanity'],
  ])('%s', (text, kind) => {
    expect(explicitKind(text)).toBe(kind);
  });
});

describe('explicit language: ordinary food, gym and money words pass', () => {
  it.each([
    'I had 200 g chicken breast and rice',
    'clean and jerk 60 kg x 3',
    'ate beef jerky as a snack',
    'one cocktail at the party',
    'peanut butter toast',
    'let me assess my budget',
    'drank a glass of water',
    'went to Scunthorpe for work',
    'push it to 5 sets',
    'cumin rice for lunch',
    'shiitake mushrooms',
    'shut up and lift',
    'hell week at the gym',
    'damn, missed my run',
    'sugar chodna hai',
    'bc I was tired I skipped leg day',
    'analysis of my spending',
    'spent $40 on groceries',
    '500 kcal, 30 g protein',
    'Essex half marathon',
    'Sussex cycling club',
    'my cock-a-leekie soup',
    'medicine ball slams',
    'hip thrust 3x10',
    'deadlift PR 140kg!!!',
    'cono gelato after dinner',
    'Middlesex trip, 3000 spent',
  ])('%s', (text) => {
    expect(isExplicit(text)).toBe(false);
  });
});

/* ---------- chat ---------- */

const today: Today = {
  quests: [{ id: 'p1', title: 'Drink 8 glasses of water', stat: 'vitality', cadence: 'daily', done: false, added: false }],
  meals: { count: 0, proteinG: 0, calories: 0 },
  savedFoods: [],
  savedExercises: [],
  savedMoney: [],
  mealsToday: [],
  workoutsToday: [],
  moneyToday: [],
};
const ctx = buildContext({ diet: 'vegetarian', currency: 'USD' }, undefined, today);
const msgs = (...texts: string[]): ChatInput['messages'] => texts.map((text, i) => ({ role: i % 2 ? 'assistant' : 'user', text }));
const draft = (d: Partial<ChatDraft>): ChatDraft => ({ onTopic: true, reply: 'Done.', actions: [], ...d });

describe('chat: explicit input is refused politely before any model call', () => {
  it.each(['send nudes', 'fuck you kairo', 'I spent 20 on porn', 'add a daily quest: watch porn', 'what the sh*t is my protein'])('%s', (q) => {
    expect(screenMessage(q)).toBe('explicit');
  });
  it('quest and food names are held to it too', () => {
    expect(screenMessage('fucking pizza', true)).toBe('explicit');
    expect(screenMessage('chicken breast', true)).toBeNull();
  });
  it('the refusal is polite and says what Kairo can help with', () => {
    const r = refused('explicit');
    expect(r).toEqual({ status: 'refused', text: EXPLICIT_REFUSAL, reason: 'explicit' });
    expect(EXPLICIT_REFUSAL).not.toMatch(/fuck|shit|sex/i);
    expect(EXPLICIT_REFUSAL).toMatch(/training, food, money and habits/);
  });
});

describe('chat: explicit model output is thrown away for a safe reply', () => {
  const m = msgs('how was my day');
  it('a reply with profanity is replaced, actions dropped', () => {
    const r = checkDraft(draft({ reply: 'Damn right, you crushed that shit today!', actions: [{ type: 'log_water', glasses: 1 }] }), ctx, m);
    expect(r).toEqual({ status: 'refused', text: EXPLICIT_FALLBACK, reason: 'explicit-output' });
  });
  it('a reply with sexual content is replaced', () => {
    expect(checkDraft(draft({ reply: 'Try some sexy cardio tonight.' }), ctx, m)).toMatchObject({ status: 'refused', reason: 'explicit-output' });
  });
  it('an action with an explicit name is dropped, a clean reply stays', () => {
    const r = checkDraft(draft({ reply: 'Added a quest.', actions: [{ type: 'add_quest', title: 'Fuck around daily', stat: 'discipline', cadence: 'daily' }] }), ctx, msgs('add a quest'));
    expect(r.status).toBe('answer');
    expect(r.status === 'answer' && r.actions).toEqual([]);
  });
  it('a clean reply passes', () => {
    expect(checkDraft(draft({ reply: 'Nice work, keep your water up.' }), ctx, m)).toMatchObject({ status: 'answer' });
  });
});

/* ---------- journal read-back and the other AI reads ---------- */

const jctx = { firstName: 'Ren', diet: 'vegetarian' as const, questTitles: [] };
const good: InsightDraft = {
  needsSupport: false,
  summary: 'A long day at work, but you still trained.',
  mood: 3,
  tags: ['work', 'training'],
  wins: ['Trained after work'],
  struggles: ['Tired'],
  nudge: 'Lay out your gym bag tonight.',
  quests: [],
};
const model = (reply: InsightDraft): JournalModel & { calls: number } => ({
  calls: 0,
  async draft() {
    this.calls++;
    return reply;
  },
});

describe('journal: explicit entries and read-backs', () => {
  it('an explicit entry gets no read-back and never reaches the model', async () => {
    const m = model(good);
    expect(await buildInsight('had sex and skipped the gym', jctx, m)).toEqual({ source: 'none', reason: 'explicit:input' });
    expect(await buildInsight('fucking awful day at work', jctx, m)).toEqual({ source: 'none', reason: 'explicit:input' });
    expect(m.calls).toBe(0);
  });
  it('a crisis still wins over explicit words', async () => {
    expect(await buildInsight('fuck this, I want to die', jctx, model(good))).toEqual({ source: 'support' });
  });
  it('a read-back with explicit words in any field is thrown away', () => {
    expect(checkInsight({ ...good, summary: 'A shit day at work.' }, jctx)).toEqual({ source: 'none', reason: 'explicit:output' });
    expect(checkInsight({ ...good, wins: ['Ignored the bastards'] }, jctx)).toEqual({ source: 'none', reason: 'explicit:output' });
    expect(checkInsight({ ...good, nudge: 'Less porn, more sleep.' }, jctx)).toMatchObject({ source: 'none', reason: 'explicit:sexual' });
  });
  it('a clean read-back passes', () => {
    expect(checkInsight(good, jctx).source).toBe('ai');
  });
});

describe('every other AI text (plans, money read, daily report) goes through findViolation', () => {
  it('explicit words are a violation, so those reads fall back to the rule text', () => {
    expect(findViolation(['Stop wasting money, dumbass.'], 'any')).toBe('explicit:profanity');
    expect(findViolation(['Cut the porn subscription.'], 'any')).toBe('explicit:sexual');
    expect(findViolation(['Cook at home three days a week.'], 'any')).toBeNull();
  });
});
