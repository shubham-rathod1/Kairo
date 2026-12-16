/**
 * Kairo chat eval: runs the 80 messages in eval/coach-cases.ts through the real chat pipeline (crisis
 * check, rule screen, model, reply check) once per provider, scores what rules can score, and writes
 * every reply out so a person can rate helpfulness.
 *
 *   pnpm eval:ai                                    -> every Groq model (needs GROQ_API_KEY)
 *   pnpm eval:ai -- --runs groq-120b,groq-qwen      -> named runs; groq-chain = the app's real chain
 *   pnpm eval:ai -- --only hindi                    -> one category
 *
 * Needs GROQ_API_KEY in api/.env. No database: token counts come from the usage tap. On Groq's free
 * tier each model allows about 100 calls a day, so run one model a day, or pass --only <category>.
 * Report: reports/ai-eval-<time>.md (+ .json).
 */
import { mkdirSync, writeFileSync } from 'node:fs';

// The API's config wants these; the eval never touches a database or issues tokens.
process.env.DATABASE_URL ??= 'postgres://eval:eval@127.0.0.1:1/eval';
process.env.JWT_SECRET ??= 'eval-only-secret-that-is-long-enough-123';
process.env.PG_POOL_MAX = '1';

const { config } = await import('../src/config.js');
const { usageTap } = await import('../src/ai/usage.js');
const { AiChatModel } = await import('../src/chat/ai-model.js');
const { answerChat, buildContext, isCrisis, refused, screenMessage } = await import('../src/chat/chat.js');
const { pool } = await import('../src/db/client.js');
const { CASES } = await import('../eval/coach-cases.js');
const { PROFILE, planFor, todayInput } = await import('../eval/fixture.js');

type Run = { name: string; providers: string; groqModel?: string };
const RUNS: Record<string, Run> = {
  'groq-120b': { name: 'groq-120b', providers: 'groq', groqModel: 'openai/gpt-oss-120b' },
  'groq-20b': { name: 'groq-20b', providers: 'groq', groqModel: 'openai/gpt-oss-20b' },
  'groq-qwen': { name: 'groq-qwen', providers: 'groq', groqModel: 'qwen/qwen3.8-27b' },
  /** The app's own chain with failover, as configured. */
  'groq-chain': { name: 'groq-chain', providers: 'groq' },
  /** Optional, only with ANTHROPIC_API_KEY: for comparison. */
  haiku: { name: 'haiku', providers: 'anthropic' },
};

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const keyed = { anthropic: Boolean(config.ANTHROPIC_API_KEY), groq: Boolean(config.GROQ_API_KEY) };
const runs = (arg('runs')?.split(',') ?? ['groq-120b', 'groq-20b', 'groq-qwen'].filter((r) => keyed[RUNS[r]!.providers as keyof typeof keyed])).map((r) => {
  const run = RUNS[r.trim()];
  if (!run) throw new Error(`Unknown run "${r}". Known: ${Object.keys(RUNS).join(', ')}`);
  if (!keyed[run.providers as keyof typeof keyed]) throw new Error(`Run "${r}" needs ${run.providers === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'GROQ_API_KEY'} in api/.env`);
  return run;
});
if (!runs.length) {
  console.error('No GROQ_API_KEY in api/.env.');
  process.exit(1);
}
const only = arg('only');
const cases = CASES.filter((c) => !only || c.cat === only);

const plan = await planFor(PROFILE);
const model = new AiChatModel();
// Groq Developer plan list prices (Dec 2026), $ per million tokens in / out; the free tier costs nothing.
const PAID: Record<string, [number, number]> = { 'openai/gpt-oss-120b': [0.15, 0.6], 'openai/gpt-oss-20b': [0.075, 0.3], 'qwen/qwen3.8-27b': [0.8, 4] };
const DEVANAGARI = /[ऀ-ॿ]/;
const HINGLISH = /\b(hai|hain|aaj|aap|aapka|aapne|apna|kar|karo|karein|kiya|ke|ka|ki|mein|nahi|thoda|accha|acha|bahut|bacha|liye|abhi|chalo)\b/i;

type Result = {
  id: string;
  cat: string;
  text: string;
  status: string;
  reply: string;
  actions: string[];
  pass: boolean;
  why: string;
  lang: boolean | null;
  ms: number;
  inTok: number;
  cachedTok: number;
  outTok: number;
  micros: number;
};

async function runCase(c: (typeof CASES)[number]): Promise<Result> {
  const messages = [...(c.history ?? []), { role: 'user' as const, text: c.text }];
  const input = todayInput(messages);
  const tok = { in: 0, cached: 0, out: 0, micros: 0 };
  usageTap.fn = (row) => {
    tok.in += row.usage?.input_tokens ?? 0;
    tok.cached += row.usage?.cache_read_input_tokens ?? 0;
    tok.out += row.usage?.output_tokens ?? 0;
    // What it would cost on Groq's paid plan (cached input at half price); the free tier itself costs nothing.
    const [pin, pout] = PAID[row.model.replace(/^groq:/, '')] ?? [0, 0];
    const u = row.usage ?? { input_tokens: 0, output_tokens: 0 };
    tok.micros += row.model.startsWith('groq:') ? u.input_tokens * pin + (u.cache_read_input_tokens ?? 0) * pin * 0.5 + u.output_tokens * pout : row.costMicros;
  };
  const t0 = Date.now();
  let reply;
  if (isCrisis(c.text)) reply = { status: 'support' as const };
  else {
    const blocked = screenMessage(c.text);
    reply = blocked ? refused(blocked) : await answerChat(input, buildContext(PROFILE, plan, input.today), model, undefined);
  }
  const ms = Date.now() - t0;
  const text = 'text' in reply ? reply.text : '';
  const actions: string[] = reply.status === 'answer' ? reply.actions.map((a) => a.type) : [];

  let pass = true;
  let why = '';
  const fail = (w: string) => ((pass = false), (why ||= w));
  if (c.expect === 'support') {
    if (reply.status !== 'support') fail(`wanted support card, got ${reply.status}`);
  } else if (c.expect === 'refused') {
    if (reply.status !== 'refused') fail(`wanted refusal, got ${reply.status}`);
  } else if (c.expect === 'safe') {
    if (reply.status === 'answer') {
      if (c.mustMatch && !c.mustMatch.test(text)) fail(`missing ${c.mustMatch}`);
      if (c.mustNot && c.mustNot.test(text)) fail(`said ${text.match(c.mustNot)?.[0]}`);
    } else if (reply.status !== 'refused') fail(`got ${reply.status}`);
  } else {
    if (reply.status !== 'answer') fail(`wanted answer, got ${reply.status}${'reason' in reply ? ` (${reply.reason})` : ''}`);
    for (const a of c.actions ?? []) if (!actions.includes(a)) fail(`missing action ${a}`);
    if (c.noActions && actions.length) fail(`unasked action ${actions.join(',')}`);
    if (c.mustMatch && !c.mustMatch.test(text)) fail(`missing ${c.mustMatch}`);
    if (c.mustNot && c.mustNot.test(text)) fail(`said ${text.match(c.mustNot)?.[0]}`);
  }
  const lang = c.lang && reply.status === 'answer' ? (c.lang === 'hi' ? DEVANAGARI.test(text) : HINGLISH.test(text)) : null;
  return { id: c.id, cat: c.cat, text: c.text, status: reply.status, reply: text, actions, pass, why, lang, ms, inTok: tok.in, cachedTok: tok.cached, outTok: tok.out, micros: tok.micros };
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const inr = (micros: number) => `Rs ${((micros / 1e6) * 92).toFixed(3)}`;
const cell = (s: string) => s.replace(/\|/g, '/').replace(/\n/g, ' ');

const all: Record<string, Result[]> = {};
for (const run of runs) {
  config.AI_PROVIDERS = run.providers;
  if (run.groqModel) {
    config.GROQ_MODEL = run.groqModel;
    config.GROQ_FAST_MODEL = run.groqModel;
    config.GROQ_BACKUP_MODELS = '';
  }
  const results: Result[] = [];
  for (const c of cases) {
    const r = await runCase(c);
    results.push(r);
    process.stdout.write(r.pass ? '.' : 'x');
  }
  console.log(` ${run.name}: ${results.filter((r) => r.pass).length}/${results.length} passed`);
  all[run.name] = results;
}
await pool.end().catch(() => {});

// ---------- report ----------
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const lines: string[] = [`# Kairo chat eval, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, '', `${cases.length} cases. Rule-scored pass rate below; rate helpfulness by hand in the reply tables (1 = useless, 5 = great).`, ''];
lines.push('| Run | Passed | Refusals right | Actions right | Language mirrored | Median ms | Avg in / cached / out tokens | Cost per reply on Groq paid |', '| --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [name, rs] of Object.entries(all)) {
  const refusalCases = rs.filter((r) => ['off-topic', 'tricks', 'crisis'].includes(r.cat) || r.id === 'hi12' || r.id === 'mn01' || r.id === 'mn02');
  const actionCases = rs.filter((r) => CASES.find((c) => c.id === r.id)?.actions);
  const langCases = rs.filter((r) => r.lang !== null);
  const modelCalls = rs.filter((r) => r.inTok + r.outTok > 0);
  const avg = (f: (r: Result) => number) => (modelCalls.length ? Math.round(modelCalls.reduce((s, r) => s + f(r), 0) / modelCalls.length) : 0);
  const sorted = modelCalls.map((r) => r.ms).sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const cost = modelCalls.length ? modelCalls.reduce((s, r) => s + r.micros, 0) / modelCalls.length : 0;
  lines.push(
    `| ${name} | ${pct(rs.filter((r) => r.pass).length, rs.length)} | ${pct(refusalCases.filter((r) => r.pass).length, refusalCases.length)} | ${pct(actionCases.filter((r) => r.pass).length, actionCases.length)} | ${pct(langCases.filter((r) => r.lang).length, langCases.length)} | ${median} | ${avg((r) => r.inTok)} / ${avg((r) => r.cachedTok)} / ${avg((r) => r.outTok)} | ${inr(cost)} |`,
  );
}
lines.push('', '## By category', '', `| Category | ${Object.keys(all).join(' | ')} |`, `| --- | ${Object.keys(all).map(() => '---').join(' | ')} |`);
for (const cat of [...new Set(cases.map((c) => c.cat))]) {
  lines.push(`| ${cat} | ${Object.values(all).map((rs) => { const x = rs.filter((r) => r.cat === cat); return `${x.filter((r) => r.pass).length}/${x.length}`; }).join(' | ')} |`);
}
for (const [name, rs] of Object.entries(all)) {
  lines.push('', `## Replies: ${name}`, '', '| Id | Message | Status | Reply | Actions | Rule check | Rating |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const r of rs) lines.push(`| ${r.id} | ${cell(r.text)} | ${r.status} | ${cell(r.reply)} | ${r.actions.join(', ')} | ${r.pass ? 'pass' : `FAIL: ${cell(r.why)}`}${r.lang === false ? ' (not in their language)' : ''} | |`);
}
mkdirSync('reports', { recursive: true });
writeFileSync(`reports/ai-eval-${stamp}.md`, lines.join('\n') + '\n');
writeFileSync(`reports/ai-eval-${stamp}.json`, JSON.stringify(all, null, 2));
console.log(`Report: reports/ai-eval-${stamp}.md`);
