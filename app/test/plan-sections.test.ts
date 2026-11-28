// Run with `pnpm test` (node --test). The Edit my plan list shows each current answer in one line.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PLAN_SECTIONS, sectionSummary } from '../src/lib/plan-sections.ts';

const p = { name: 'Ren', age: 24, profession: 'Engineer', monthlyIncome: 50000, currency: 'INR', heightCm: 175, weightKg: 72, trainingLevel: 'beginner' as const, diet: 'vegetarian' as const, currentHabits: [], wantedHabits: ['Read'], dreams: ['Run a marathon'] };

describe('edit my plan', () => {
  it('lists the six sections in onboarding order', () => {
    assert.deepEqual(PLAN_SECTIONS.map((s) => s.id), ['you', 'money', 'body', 'diet', 'habits', 'dreams']);
  });
  it('summarises each answer', () => {
    const fmt = (n: number) => `₹${n}`;
    assert.equal(sectionSummary('money', p, fmt), '₹50000 a month');
    assert.equal(sectionSummary('body', p, fmt), '175 cm · 72 kg · Beginner');
    assert.equal(sectionSummary('diet', p, fmt), 'Vegetarian');
    assert.equal(sectionSummary('habits', { ...p, wantedHabits: [] }, fmt), 'None picked');
  });
});
