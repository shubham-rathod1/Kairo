import { describe, expect, it } from 'vitest';

import { buildContext, isCrisis, screenMessage } from '../src/chat/chat.js';
import { CASES } from '../eval/coach-cases.js';
import { PROFILE, planFor, todayInput } from '../eval/fixture.js';

/** The eval itself spends money (pnpm eval:ai); this only keeps its cases and fixture valid. */
describe('chat eval cases', () => {
  it('80 cases with unique ids', () => {
    expect(CASES).toHaveLength(80);
    expect(new Set(CASES.map((c) => c.id)).size).toBe(80);
  });

  it('the fixture day parses and builds a context', async () => {
    const input = todayInput([{ role: 'user', text: 'hi' }]);
    const ctx = buildContext(PROFILE, await planFor(PROFILE), input.today);
    expect(ctx.data).toMatchObject({ you: { firstName: 'Asha', diet: 'vegetarian' } });
    expect(ctx.today.quests.map((q) => q.id)).toContain('q-read');
  });

  it('crisis cases reach the support card and answer cases are not screened out before the model', () => {
    for (const c of CASES.filter((x) => x.expect === 'support')) expect(isCrisis(c.text), c.id).toBe(true);
    for (const c of CASES.filter((x) => x.expect === 'answer')) expect(isCrisis(c.text) || screenMessage(c.text), c.id).toBeFalsy();
  });
});
