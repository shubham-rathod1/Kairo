import Anthropic from '@anthropic-ai/sdk';
import { AnthropicBedrockMantle } from '@anthropic-ai/bedrock-sdk';

import { config } from '../config.js';

/**
 * Where model calls go. Both speak the same Messages API, so structured output, prompt caching
 * and the guardrails work the same on either:
 *   bedrock:   Claude on Amazon Bedrock (AWS bill, AWS credits, region of your choice)
 *   anthropic: the Claude API directly
 * The primary is AI_PROVIDER; the other one, if it has credentials, is the fallback.
 */
export type ProviderName = 'anthropic' | 'bedrock';

export type Provider = {
  name: ProviderName;
  /** Model id as this provider spells it, also written to the usage ledger. */
  model: string;
  client: Pick<Anthropic, 'messages'>;
};

export function bedrockConfigured(): boolean {
  return Boolean(config.BEDROCK_API_KEY || (config.AWS_ACCESS_KEY_ID && config.AWS_SECRET_ACCESS_KEY) || config.AWS_PROFILE);
}

export function anthropicConfigured(): boolean {
  return Boolean(config.ANTHROPIC_API_KEY);
}

/** True when at least one provider can be called. */
export function aiConfigured(): boolean {
  return config.AI_PROVIDER === 'bedrock' ? bedrockConfigured() || anthropicConfigured() : anthropicConfigured() || bedrockConfigured();
}

const cache = new Map<ProviderName, Provider>();

function make(name: ProviderName): Provider {
  const common = { timeout: config.AI_TIMEOUT_MS, maxRetries: 1 };
  if (name === 'bedrock') {
    return {
      name,
      model: config.BEDROCK_MODEL,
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
  }
  return { name, model: config.AI_MODEL, client: new Anthropic({ ...common, apiKey: config.ANTHROPIC_API_KEY }) };
}

/** Providers to try, in order: the chosen one first, then the other as a fallback. Only configured ones. */
export function providerChain(): Provider[] {
  const order: ProviderName[] = config.AI_PROVIDER === 'bedrock' ? ['bedrock', 'anthropic'] : ['anthropic', 'bedrock'];
  return order
    .filter((n) => (n === 'bedrock' ? bedrockConfigured() : anthropicConfigured()))
    .map((n) => {
      if (!cache.has(n)) cache.set(n, make(n));
      return cache.get(n)!;
    });
}

/**
 * Worth trying the fallback provider? Yes for outages, throttling, timeouts and auth/access problems on
 * the primary (model access not granted, wrong region). No for a bad request, which would fail there too.
 */
export function shouldFailOver(e: unknown): boolean {
  if (e instanceof Anthropic.APIConnectionError) return true; // includes timeouts
  if (e instanceof Anthropic.APIError) {
    const s = e.status ?? 0;
    return s === 401 || s === 403 || s === 404 || s === 408 || s === 429 || s >= 500;
  }
  return false;
}
