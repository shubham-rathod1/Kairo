import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

import { config } from '../config.js';
import { AiHttpError, providerChain, shouldFailOver, type AnthropicProvider, type OpenAiProvider, type Provider } from './providers.js';
import { recordUsage, type AiJob, type TokenUsage } from './usage.js';

type Opts<S extends z.ZodType> = {
  job: AiJob;
  userId?: string;
  system: string;
  user: string;
  schema: S;
  maxTokens: number;
};

type Result<T> = { value: T | null; usage?: TokenUsage; outcome: string };

/**
 * One structured call: a fixed system prompt, the user's data in the user turn, and a zod schema the
 * reply must match. Returns null on refusal, a cut-off reply, or a reply that does not fit the schema.
 * Tries each provider in the chain in order, moving on only when one is down, throttled or not set up.
 * Every attempt lands in the usage ledger, including failed ones.
 */
export async function callStructured<S extends z.ZodType>(opts: Opts<S>, chain: Provider[] = providerChain(opts.job)): Promise<z.infer<S> | null> {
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
  let r: Result<z.infer<S>> = { value: null, outcome: 'error' };
  try {
    r = p.kind === 'anthropic' ? await viaAnthropic(p, opts) : await viaOpenAi(p, opts);
    return r.value;
  } catch (e) {
    r.outcome =
      e instanceof Anthropic.APIConnectionTimeoutError || (e instanceof Error && e.name === 'TimeoutError')
        ? 'timeout'
        : e instanceof Anthropic.APIError
          ? `api:${e.status ?? 'x'}`
          : e instanceof AiHttpError
            ? `api:${e.status}`
            : 'error';
    throw e;
  } finally {
    await recordUsage({ userId: opts.userId, job: opts.job, model: `${p.name}:${p.model}`, usage: r.usage, outcome: r.outcome, price: p.price }).catch(() => {});
  }
}

async function viaAnthropic<S extends z.ZodType>(p: AnthropicProvider, opts: Opts<S>): Promise<Result<z.infer<S>>> {
  const response = await p.client.messages.parse({
    model: p.model,
    max_tokens: opts.maxTokens,
    output_config: { effort: 'low', format: zodOutputFormat(opts.schema) },
    system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: opts.user }],
  });
  const usage = response.usage;
  if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') return { value: null, usage, outcome: `stop:${response.stop_reason}` };
  const value = (response.parsed_output as z.infer<S> | null) ?? null;
  return { value, usage, outcome: value ? 'ok' : 'no-output' };
}

type ChatResponse = {
  choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } };
  error?: { message?: string };
};

/** Pull a JSON object out of a reply, tolerating a ```json fence some models add. */
export function extractJson(text: string): unknown {
  const t = text.trim();
  const fenced = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)?.[1] ?? t;
  const start = fenced.indexOf('{');
  const end = fenced.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  try {
    return JSON.parse(fenced.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * Groq, Gemini and most free hosts speak the OpenAI chat API. Ask for JSON matching the schema; if a
 * model does not support schema mode, ask again for plain JSON with the schema in the prompt. Either
 * way the reply is checked against the zod schema here, so a sloppy model cannot slip anything through.
 */
async function viaOpenAi<S extends z.ZodType>(p: OpenAiProvider, opts: Opts<S>): Promise<Result<z.infer<S>>> {
  const jsonSchema = z.toJSONSchema(opts.schema, { target: 'draft-7' });
  const system = `${opts.system}\n\nReply with one JSON object only, no other text. It must match this JSON schema:\n${JSON.stringify(jsonSchema)}`;
  const send = async (format: object) => {
    const res = await fetch(`${p.baseURL}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${p.apiKey}`, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(config.AI_TIMEOUT_MS),
      body: JSON.stringify({
        model: p.model,
        max_tokens: opts.maxTokens,
        temperature: 0.4,
        response_format: format,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: opts.user },
        ],
        ...p.extra,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as ChatResponse;
    if (!res.ok) throw new AiHttpError(res.status, body.error?.message ?? `HTTP ${res.status}`);
    return body;
  };

  let body: ChatResponse;
  try {
    body = await send({ type: 'json_schema', json_schema: { name: 'reply', schema: jsonSchema, strict: false } });
  } catch (e) {
    if (!(e instanceof AiHttpError && e.status === 400 && /response_format|json_schema|schema/i.test(e.message))) throw e;
    body = await send({ type: 'json_object' });
  }

  const u = body.usage ?? {};
  const cached = u.prompt_tokens_details?.cached_tokens ?? 0;
  const usage: TokenUsage = { input_tokens: (u.prompt_tokens ?? 0) - cached, output_tokens: u.completion_tokens ?? 0, cache_read_input_tokens: cached };
  const choice = body.choices?.[0];
  if (choice?.message?.refusal) return { value: null, usage, outcome: 'stop:refusal' };
  if (choice?.finish_reason === 'length') return { value: null, usage, outcome: 'stop:max_tokens' };
  const parsed = opts.schema.safeParse(extractJson(choice?.message?.content ?? ''));
  return parsed.success ? { value: parsed.data, usage, outcome: 'ok' } : { value: null, usage, outcome: 'shape' };
}
