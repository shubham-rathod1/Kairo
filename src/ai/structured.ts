import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { z } from 'zod';

import { config } from '../config.js';
import { recordUsage, type AiJob } from './usage.js';

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!config.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set');
  client ??= new Anthropic({ apiKey: config.ANTHROPIC_API_KEY, timeout: config.AI_TIMEOUT_MS, maxRetries: 1 });
  return client;
}

/**
 * One structured call: a cached, fixed system prompt, the user's data in the user turn, and a zod schema
 * the reply must match. Returns null on refusal or a cut-off reply. Every call lands in the usage ledger,
 * including ones that fail after the model ran, because those still cost money.
 */
export async function callStructured<S extends z.ZodType>(opts: {
  job: AiJob;
  userId?: string;
  system: string;
  user: string;
  schema: S;
  maxTokens: number;
}): Promise<z.infer<S> | null> {
  const model = config.AI_MODEL;
  let outcome = 'error';
  let usage: Anthropic.Usage | undefined;
  try {
    const response = await getClient().messages.parse({
      model,
      max_tokens: opts.maxTokens,
      output_config: { effort: 'low', format: zodOutputFormat(opts.schema) },
      system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: opts.user }],
    });
    usage = response.usage;
    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
      outcome = `stop:${response.stop_reason}`;
      return null;
    }
    outcome = response.parsed_output ? 'ok' : 'no-output';
    return (response.parsed_output as z.infer<S> | null) ?? null;
  } catch (e) {
    outcome = e instanceof Anthropic.APIConnectionTimeoutError ? 'timeout' : e instanceof Anthropic.APIError ? `api:${e.status ?? 'x'}` : 'error';
    throw e;
  } finally {
    await recordUsage({ userId: opts.userId, job: opts.job, model, usage, outcome }).catch(() => {});
  }
}
