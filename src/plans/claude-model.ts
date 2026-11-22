import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

import { AiDraftSchema, type AiDraft, type AiInput, type PlanModel } from './llm-engine.js';

/** Stable across requests so it is cached; only the user's trimmed profile changes per call. */
export const SYSTEM = `You are Kairo's plan writer. Kairo is a self-improvement app where daily quests earn XP across six stats: strength, discipline, vitality, wealth, intellect, charisma.

Write a personal plan for the user described in the message, as the JSON format requested.

Rules you must follow:
- The diet is strict. Never mention a food the diet forbids. Jain: no meat, fish, eggs, onion, garlic, potato, carrot, beetroot, radish or ginger. Vegan: no animal products, including dairy, eggs and honey. Vegetarian: no meat, fish or eggs. Eggetarian: no meat or fish. Pescatarian: no meat. Halal: no pork or alcohol. Kosher: no pork or shellfish. Keto: no rice, roti, bread, pasta, sugar or potato.
- Numbers are fixed by the app: use the given protein target, training days and saving percentage as they are. Don't invent other targets.
- No medical, injury, medication or supplement-dose advice, no crash diets or fasting. Training is general fitness for the stated level.
- Money advice is about habits: budgeting, an emergency fund, automatic saving, skills that raise income. Never recommend specific stocks, funds, crypto, loans or gambling.
- Every wanted habit becomes a daily quest. Quests are concrete actions someone can tick off today ("Walk 20 minutes after lunch"), never vague goals.
- Write in plain, warm, direct English. Motivate without shaming, and never comment on looks or body shape.`;

export class ClaudePlanModel implements PlanModel {
  private client: Anthropic;

  constructor(
    apiKey: string,
    private model: string,
    timeoutMs: number,
  ) {
    this.client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 1 });
  }

  async draft(input: AiInput): Promise<AiDraft | null> {
    const response = await this.client.messages.parse({
      model: this.model,
      max_tokens: 4000,
      output_config: { effort: 'low', format: zodOutputFormat(AiDraftSchema) },
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: `Build the plan for this user:\n${JSON.stringify(input, null, 2)}` }],
    });
    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') return null;
    return response.parsed_output ?? null;
  }
}
