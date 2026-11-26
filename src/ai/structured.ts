import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { z } from 'zod';

import { providerChain, shouldFailOver, type Provider } from './providers.js';
import { recordUsage, type AiJob } from './usage.js';

type Opts<S extends z.ZodType> = {
  job: AiJob;
  userId?: string;
  system: string;
  user: string;
  schema: S;
  maxTokens: number;
};

/**
 * One structured call: a cached, fixed system prompt, the user's data in the user turn, and a zod schema
 * the reply must match. Returns null on refusal or a cut-off reply. Tries the primary provider, and the
 * fallback only when the primary is down, throttled or not set up. Every attempt lands in the usage
 * ledger, including failed ones, because those can still cost money.
 */
export async function callStructured<S extends z.ZodType>(opts: Opts<S>, chain: Provider[] = providerChain()): Promise<z.infer<S> | null> {
  if (!chain.length) throw new Error('No AI provider is configured');
  let lastError: unknown;
  for (const [i, p] of chain.entries()) {
    try {
      return await callOnce(p, opts);
    } catch (e) {
      lastError = e;
      if (i === chain.length - 1 || !shouldFailOver(e)) throw e;
    }
  }
  throw lastError;
}

async function callOnce<S extends z.ZodType>(p: Provider, opts: Opts<S>): Promise<z.infer<S> | null> {
  let outcome = 'error';
  let usage: Anthropic.Usage | undefined;
  try {
    const response = await p.client.messages.parse({
      model: p.model,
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
    await recordUsage({ userId: opts.userId, job: opts.job, model: `${p.name}:${p.model}`, usage, outcome }).catch(() => {});
  }
}
