import { callStructured } from '../ai/structured.js';
import { ChatDraftSchema, SYSTEM, userTurn, type ChatContext, type ChatDraft, type ChatInput, type ChatModel } from './chat.js';

/** No tools, no browsing: one structured call with a small output budget. */
export class AiChatModel implements ChatModel {
  async draft(ctx: ChatContext, messages: ChatInput['messages'], userId?: string): Promise<ChatDraft | null> {
    return callStructured({ job: 'coach', userId, system: SYSTEM, user: userTurn(ctx, messages), schema: ChatDraftSchema, maxTokens: 1400 });
  }
}
