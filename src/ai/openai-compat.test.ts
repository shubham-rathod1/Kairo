import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { pool } from '../db/client.js';
import type { OpenAiProvider } from './providers.js';
import { extractJson, callStructured } from './structured.js';

const Schema = z.object({ answer: z.string() });
const opts = { job: 'plan' as const, system: 'Be brief.', user: 'hi', schema: Schema, maxTokens: 200 };

type Seen = { url: string; auth: string | undefined; body: Record<string, unknown> };
const seen: Seen[] = [];
/** What the fake host does next: status, the reply text, or reject schema mode. */
let mode: { status: number; content?: string; rejectSchema?: boolean; finish?: string } = { status: 200 };

const server = createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => {
    const body = JSON.parse(raw || '{}');
    seen.push({ url: req.url ?? '', auth: req.headers.authorization, body });
    const fmt = (body.response_format as { type: string }).type;
    if (mode.rejectSchema && fmt === 'json_schema') {
      res.writeHead(400, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ error: { message: 'response_format json_schema is not supported for this model' } }));
    }
    res.writeHead(mode.status, { 'content-type': 'application/json' });
    if (mode.status !== 200) return res.end(JSON.stringify({ error: { message: 'Rate limit reached for model' } }));
    res.end(
      JSON.stringify({
        choices: [{ finish_reason: mode.finish ?? 'stop', message: { role: 'assistant', content: mode.content ?? JSON.stringify({ answer: `from ${body.model}` }) } }],
        usage: { prompt_tokens: 40, completion_tokens: 8 },
      }),
    );
  });
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

const free = { kind: 'openai' as const, private: true, price: { in: 0, out: 0 }, baseURL: base, apiKey: 'test-key' };
const groq: OpenAiProvider = { ...free, name: 'groq', model: 'openai/gpt-oss-120b', extra: { reasoning_effort: 'low' } };
const gemini: OpenAiProvider = { ...free, name: 'gemini', model: 'gemini-3.5-flash-lite', private: false };

afterAll(async () => {
  server.close();
  await pool.end();
});

describe('free OpenAI-compatible providers', () => {
  it('asks for schema JSON and checks the reply', async () => {
    seen.length = 0;
    mode = { status: 200 };
    expect(await callStructured(opts, [groq])).toEqual({ answer: 'from openai/gpt-oss-120b' });
    expect(seen[0]!.url).toBe('/chat/completions');
    expect(seen[0]!.auth).toBe('Bearer test-key');
    expect(seen[0]!.body).toMatchObject({ model: 'openai/gpt-oss-120b', reasoning_effort: 'low', response_format: { type: 'json_schema' } });
  });

  it('moves to the next provider when the free allowance is used up (429)', async () => {
    seen.length = 0;
    let calls = 0;
    const busy: OpenAiProvider = { ...groq, baseURL: `${base}/busy` };
    mode = { status: 200 };
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls++;
      if (String(url).includes('/busy')) return new Response(JSON.stringify({ error: { message: 'Rate limit' } }), { status: 429 });
      return origFetch(url, init);
    }) as typeof fetch;
    try {
      expect(await callStructured(opts, [busy, gemini])).toEqual({ answer: 'from gemini-3.5-flash-lite' });
    } finally {
      globalThis.fetch = origFetch;
    }
    expect(calls).toBe(2);
  });

  it('falls back to plain JSON mode when a model has no schema mode', async () => {
    seen.length = 0;
    mode = { status: 200, rejectSchema: true };
    expect(await callStructured(opts, [groq])).toEqual({ answer: 'from openai/gpt-oss-120b' });
    expect(seen.map((s) => (s.body.response_format as { type: string }).type)).toEqual(['json_schema', 'json_object']);
  });

  it('returns null for a reply that does not fit the schema, or was cut off', async () => {
    mode = { status: 200, content: '{"wrong": 1}' };
    expect(await callStructured(opts, [groq])).toBeNull();
    mode = { status: 200, finish: 'length' };
    expect(await callStructured(opts, [groq])).toBeNull();
  });

  it('does not fail over on a bad request', async () => {
    mode = { status: 400 };
    await expect(callStructured(opts, [groq, gemini])).rejects.toThrow();
  });

  it('reads JSON wrapped in a code fence', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Sure! {"a":2}')).toEqual({ a: 2 });
    expect(extractJson('nope')).toBeNull();
  });
});
