import { callStructured } from '../ai/structured.js';
import { AskDraftSchema, SYSTEM, userTurn, type AskContext, type AskDraft, type AskModel } from './ask.js';

/** No tools, no browsing: one structured call with a small output budget. */
export class AiAskModel implements AskModel {
  async draft(ctx: AskContext, question: string, userId?: string): Promise<AskDraft | null> {
    return callStructured({ job: 'coach', userId, system: SYSTEM, user: userTurn(ctx, question), schema: AskDraftSchema, maxTokens: 900 });
  }
}
