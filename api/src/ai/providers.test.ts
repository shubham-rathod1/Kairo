import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

import Anthropic from '@anthropic-ai/sdk';
import { AnthropicBedrockMantle } from '@anthropic-ai/bedrock-sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { pool } from '../db/client.js';
import type { AnthropicProvider, Provider } from './providers.js';
import { config } from '../config.js';
import { groqModels, providerChain, shouldFailOver } from './providers.js';
import { callStructured } from './structured.js';

const Schema = z.object({ answer: z.string() });
const opts = { job: 'journal' as const, system: 'Reply as JSON.', user: 'hi', schema: Schema, maxTokens: 200 };

/** A Messages API reply carrying `json` as the text block, the way structured output arrives. */
const reply = (json: object, model = 'm') => ({
  id: 'msg_1',
  type: 'message',
  role: 'assistant',
  model,
  content: [{ type: 'text', text: JSON.stringify(json) }],
  stop_reason: 'end_turn',
  stop_sequence: null,
  usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
});

const seen: { url: string; headers: IncomingMessage['headers']; body: Record<string, unknown> }[] = [];
let status = 200;
const server = createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => {
    const body = JSON.parse(raw || '{}');
    seen.push({ url: req.url ?? '', headers: req.headers, body });
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(status === 200 ? reply({ answer: `from ${body.model}` }, body.model) : { type: 'error', error: { type: 'overloaded_error', message: 'busy' } }));
  });
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

const paid = { private: true, price: { in: 0.1, out: 0.5 } };
const bedrock: AnthropicProvider = { kind: 'anthropic', ...paid, name: 'bedrock', model: 'anthropic.claude-haiku-5-5', client: new AnthropicBedrockMantle({ baseURL: base, apiKey: 'test-bedrock-key', awsRegion: 'us-east-1', maxRetries: 0 }) };
const direct: AnthropicProvider = { kind: 'anthropic', ...paid, name: 'anthropic', model: 'claude-haiku-5-5', client: new Anthropic({ baseURL: base, apiKey: 'test-key', maxRetries: 0 }) };

afterAll(async () => {
  server.close();
  await pool.end();
});

describe('AI providers', () => {
  it('sends the same structured request through Bedrock with the anthropic. model id', async () => {
    seen.length = 0;
    status = 200;
    expect(await callStructured(opts, [bedrock, direct])).toEqual({ answer: 'from anthropic.claude-haiku-5-5' });
    expect(seen).toHaveLength(1);
    expect(seen[0]!.body.model).toBe('anthropic.claude-haiku-5-5');
    expect(seen[0]!.body.output_config).toMatchObject({ effort: 'low', format: { type: 'json_schema' } });
    expect(JSON.stringify(seen[0]!.body.system)).toContain('ephemeral');
  });

  it('falls back to the Claude API when Bedrock is overloaded', async () => {
    seen.length = 0;
    status = 529;
    const busyBedrock: AnthropicProvider = { ...bedrock };
    const okDirect: AnthropicProvider = {
      ...direct,
      client: { messages: { parse: async () => ({ ...reply({ answer: 'direct' }), parsed_output: { answer: 'direct' } }) } } as unknown as AnthropicProvider['client'],
    };
    expect(await callStructured(opts, [busyBedrock, okDirect])).toEqual({ answer: 'direct' });
    expect(seen).toHaveLength(1);
  });

  it('Groq only by default: chat starts on the big model, light jobs on the small one, each falling back to the others', () => {
    expect(config.AI_PROVIDERS).toBe('groq');
    expect(groqModels('coach')).toEqual(['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b']);
    expect(groqModels('journal')).toEqual(['openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-120b']);
    const before = config.GROQ_API_KEY;
    config.GROQ_API_KEY = 'test';
    const chain = providerChain('food');
    config.GROQ_API_KEY = before;
    expect(chain.map((p) => `${p.name}:${p.model}`)).toEqual(['groq:openai/gpt-oss-20b', 'groq:qwen/qwen3.8-27b', 'groq:openai/gpt-oss-120b']);
    expect(chain.map((p) => (p.kind === 'openai' ? p.extra : null))).toEqual([{ reasoning_effort: 'low', include_reasoning: false }, { reasoning_effort: 'none' }, { reasoning_effort: 'low', include_reasoning: false }]);
  });

  it('does not fail over on a bad request, which would fail anywhere', () => {
    expect(shouldFailOver(new Anthropic.BadRequestError(400, undefined, 'bad', new Headers()))).toBe(false);
    expect(shouldFailOver(new Anthropic.RateLimitError(429, undefined, 'slow', new Headers()))).toBe(true);
    expect(shouldFailOver(new Anthropic.PermissionDeniedError(403, undefined, 'no model access', new Headers()))).toBe(true);
    expect(shouldFailOver(new Anthropic.APIConnectionTimeoutError())).toBe(true);
  });
});
