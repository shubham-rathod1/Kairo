import Anthropic from '@anthropic-ai/sdk';
import { AnthropicBedrockMantle } from '@anthropic-ai/bedrock-sdk';

import { config } from '../config.js';
import type { AiJob } from './usage.js';

/**
 * Where model calls go. Kairo runs on Groq only (Dec 2026 plan):
 *   groq:      open models on Groq (gpt-oss-120b, gpt-oss-20b, Qwen), OpenAI-compatible. Free tier first;
 *              each model is its own link in the chain, so a model whose daily allowance is used up
 *              hands over to the next one.
 *   gemini, anthropic, bedrock: still supported, but only used if listed in AI_PROVIDERS and keyed.
 * AI_PROVIDERS sets the order; only providers with a key are used. A provider whose terms let it
 * train on what we send (Gemini's free tier) never sees private text: journal entries and spending.
 */
export type ProviderName = 'groq' | 'gemini' | 'anthropic' | 'bedrock';

type Base = {
  name: ProviderName;
  /** Model id as this provider spells it, also written to the usage ledger. */
  model: string;
  /** False when the provider's terms allow it to use our requests for training. */
  private: boolean;
  /** USD per million tokens, for the ledger and the monthly budget. 0 on free tiers. */
  price: { in: number; out: number };
};

export type AnthropicProvider = Base & { kind: 'anthropic'; client: Pick<Anthropic, 'messages'> };
export type OpenAiProvider = Base & { kind: 'openai'; baseURL: string; apiKey: string; extra?: Record<string, unknown> };
export type Provider = AnthropicProvider | OpenAiProvider;

/** Jobs whose input is the user's private writing, money or daily life. */
export const PRIVATE_JOBS: ReadonlySet<AiJob> = new Set(['journal', 'money', 'report', 'coach']);

export function bedrockConfigured(): boolean {
  return Boolean(config.BEDROCK_API_KEY || (config.AWS_ACCESS_KEY_ID && config.AWS_SECRET_ACCESS_KEY) || config.AWS_PROFILE);
}

const keyed: Record<ProviderName, () => boolean> = {
  groq: () => Boolean(config.GROQ_API_KEY),
  gemini: () => Boolean(config.GEMINI_API_KEY),
  anthropic: () => Boolean(config.ANTHROPIC_API_KEY),
  bedrock: bedrockConfigured,
};

const order = (): ProviderName[] =>
  config.AI_PROVIDERS.split(',')
    .map((s) => s.trim())
    .filter((s): s is ProviderName => s in keyed);

const isPrivate = (n: ProviderName) => (n === 'gemini' ? config.GEMINI_PAID : true);

/** True when at least one provider can run this job (any job when none is given). */
export function aiConfigured(job?: AiJob): boolean {
  return order().some((n) => keyed[n]() && (!job || !PRIVATE_JOBS.has(job) || isPrivate(n)));
}

/** Jobs that start on the big model: the ones people read closely. The rest start on the small one. */
const HEAVY: ReadonlySet<AiJob> = new Set(['plan', 'refresh', 'coach']);

/**
 * Groq models to try for this job, in order: its main model, the backups, then the other main model.
 * Each has its own free daily allowance, so the chain stretches the free tier across all of them.
 */
export function groqModels(job: AiJob): string[] {
  const backups = config.GROQ_BACKUP_MODELS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const list = HEAVY.has(job) ? [config.GROQ_MODEL, ...backups, config.GROQ_FAST_MODEL] : [config.GROQ_FAST_MODEL, ...backups, config.GROQ_MODEL];
  return [...new Set(list)];
}

/** Keep thinking short (gpt-oss) or off (Qwen): replies are short and every token counts against the free allowance. */
function groqExtra(model: string): Record<string, unknown> | undefined {
  if (model.includes('gpt-oss')) return { reasoning_effort: 'low', include_reasoning: false };
  if (model.includes('qwen')) return { reasoning_effort: 'none' };
  return undefined;
}

const cache = new Map<string, Provider>();

function make(name: ProviderName, groqModel = config.GROQ_MODEL): Provider {
  const common = { timeout: config.AI_TIMEOUT_MS, maxRetries: 1 };
  const paid = { in: config.AI_PRICE_IN_PER_M, out: config.AI_PRICE_OUT_PER_M };
  switch (name) {
    case 'groq':
      return {
        kind: 'openai',
        name,
        model: groqModel,
        private: true,
        price: { in: config.GROQ_PRICE_IN_PER_M, out: config.GROQ_PRICE_OUT_PER_M },
        baseURL: 'https://api.groq.com/openai/v1',
        apiKey: config.GROQ_API_KEY!,
        extra: groqExtra(groqModel),
      };
    case 'gemini':
      return {
        kind: 'openai',
        name,
        model: config.GEMINI_MODEL,
        private: isPrivate('gemini'),
        price: { in: 0, out: 0 },
        baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai',
        apiKey: config.GEMINI_API_KEY!,
      };
    case 'bedrock':
      return {
        kind: 'anthropic',
        name,
        model: config.BEDROCK_MODEL,
        private: true,
        price: paid,
        client: new AnthropicBedrockMantle({
          ...common,
          awsRegion: config.AWS_REGION,
          ...(config.BEDROCK_API_KEY
            ? { apiKey: config.BEDROCK_API_KEY }
            : config.AWS_ACCESS_KEY_ID
              ? { awsAccessKey: config.AWS_ACCESS_KEY_ID, awsSecretAccessKey: config.AWS_SECRET_ACCESS_KEY ?? null }
              : { awsProfile: config.AWS_PROFILE }),
        }),
      };
    case 'anthropic':
      return { kind: 'anthropic', name, model: config.AI_MODEL, private: true, price: paid, client: new Anthropic({ ...common, apiKey: config.ANTHROPIC_API_KEY }) };
  }
}

/** Providers to try for this job, in AI_PROVIDERS order, keyed ones only, private ones only for private jobs. */
export function providerChain(job: AiJob): Provider[] {
  return order()
    .filter((n) => keyed[n]() && (!PRIVATE_JOBS.has(job) || isPrivate(n)))
    .flatMap((n) => (n === 'groq' ? groqModels(job) : ['']).map((m) => {
      const id = `${n}:${m}`;
      if (!cache.has(id)) cache.set(id, make(n, m || undefined));
      return cache.get(id)!;
    }));
}

/** An HTTP error from an OpenAI-compatible provider. */
export class AiHttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Worth trying the next provider? Yes for outages, throttling (a free tier's daily allowance used up, or a
 * request too big for its per-minute allowance),
 * timeouts and auth/access problems. No for a bad request, which would fail there too.
 */
export function shouldFailOver(e: unknown): boolean {
  const retryable = (s: number) => s === 401 || s === 403 || s === 404 || s === 408 || s === 413 || s === 429 || s >= 500;
  if (e instanceof Anthropic.APIConnectionError) return true; // includes timeouts
  if (e instanceof Anthropic.APIError) return retryable(e.status ?? 0);
  if (e instanceof AiHttpError) return retryable(e.status);
  // fetch network failures and our own timeouts
  if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError' || e.name === 'TypeError')) return true;
  return false;
}
