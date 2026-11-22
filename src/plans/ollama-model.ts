import { z } from 'zod';

import { SYSTEM } from './claude-model.js';
import { AiDraftSchema, type AiDraft, type AiInput, type PlanModel } from './llm-engine.js';

const FORMAT = z.toJSONSchema(AiDraftSchema);

/**
 * Local model through Ollama's chat API with a JSON-schema `format`, so the reply
 * is constrained to the plan shape. Free and offline; meant for testing.
 */
export class OllamaPlanModel implements PlanModel {
  constructor(
    private url: string,
    private model: string,
    private timeoutMs: number,
  ) {}

  async draft(input: AiInput): Promise<AiDraft | null> {
    const res = await fetch(`${this.url.replace(/\/$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(this.timeoutMs),
      body: JSON.stringify({
        model: this.model,
        stream: false,
        think: false,
        format: FORMAT,
        options: { temperature: 0.6 },
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: `Build the plan for this user:\n${JSON.stringify(input, null, 2)}` },
        ],
      }),
    }).catch((e: unknown) => {
      throw new Error(e instanceof Error && e.name === 'TimeoutError' ? 'timeout' : 'ollama unreachable');
    });
    if (!res.ok) throw new Error(`ollama ${res.status}`);
    const body = (await res.json()) as { message?: { content?: string } };
    const text = body.message?.content;
    if (!text) return null;
    try {
      return JSON.parse(text) as AiDraft;
    } catch {
      return null;
    }
  }
}
