/**
 * Load test: many users sign up, sign in, then use the app (sync every few seconds, open Status now and then).
 * Plain Node, no extra tools. Runs against a LOCAL API only, never the production server.
 *
 *   pnpm load-test                                   # 200 users for 60 s against http://localhost:4000
 *   pnpm load-test --users 500 --duration 120 --think 2000
 *   pnpm load-test --url http://localhost:4010    # the Docker stack (docker-compose.prod.yml)
 *
 * Each simulated user gets its own fake IP (X-Forwarded-For) so the per-IP sign-in limit acts as it
 * would for real phones. Only works without a proxy in front; Caddy ignores that header from clients.
 *
 * Prints requests/s, latency percentiles per endpoint, errors, and the peak number of Postgres connections
 * (when DATABASE_URL is set, as it is with --env-file=.env).
 */
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';

import pg from 'pg';

const { values: opt } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:4000' },
    users: { type: 'string', default: '200' },
    duration: { type: 'string', default: '60' },
    /** Pause between one user's requests, ms. A real phone syncs a few seconds after a change. */
    think: { type: 'string', default: '1000' },
    /** Rows each sync pushes (a few logged meals, a workout, progress). */
    rows: { type: 'string', default: '5' },
    /** Seconds over which users sign up. Sign-up hashes the password (deliberately slow), so a big burst is CPU-heavy. */
    ramp: { type: 'string', default: '5' },
    'allow-remote': { type: 'boolean', default: false },
  },
  allowPositionals: true,
});

const base = opt.url.replace(/\/$/, '');
const host = new URL(base).hostname;
if (!['localhost', '127.0.0.1', '::1', 'api', 'host.docker.internal'].includes(host) && !opt['allow-remote']) {
  console.error(`Refusing to load test ${host}: this hammers the server. Point --url at a local stack.`);
  process.exit(1);
}
const USERS = Number(opt.users);
const DURATION_MS = Number(opt.duration) * 1000;
const THINK = Number(opt.think);
const ROWS = Number(opt.rows);
const RAMP_MS = Number(opt.ramp) * 1000;

type Stat = { ms: number[]; errors: number; codes: Map<number, number> };
const stats = new Map<string, Stat>();
const stat = (name: string) => stats.get(name) ?? (stats.set(name, { ms: [], errors: 0, codes: new Map() }), stats.get(name)!);

async function call(name: string, path: string, init: { method?: string; body?: unknown; token?: string; ip: string }) {
  const s = stat(name);
  const t = performance.now();
  try {
    const res = await fetch(base + path, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: {
        'x-forwarded-for': init.ip,
        'accept-encoding': 'gzip',
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    s.ms.push(performance.now() - t);
    s.codes.set(res.status, (s.codes.get(res.status) ?? 0) + 1);
    if (!res.ok) s.errors++;
    return { status: res.status, json: json as Record<string, unknown> | null };
  } catch {
    s.ms.push(performance.now() - t);
    s.errors++;
    s.codes.set(0, (s.codes.get(0) ?? 0) + 1);
    return { status: 0, json: null };
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = (ms: number) => ms * (0.5 + Math.random());

function changes(n: number, now: number) {
  const out: object[] = [];
  for (let i = 0; i < n - 1; i++) {
    out.push({ kind: 'meals', id: randomUUID(), data: { name: 'Dal and rice', calories: 520, proteinG: 18, carbsG: 80, fatG: 12, day: '2026-12-04' }, updatedAt: now });
  }
  out.push({ kind: 'state', id: 'game', data: { xp: Math.floor(Math.random() * 5000), level: 7, streak: 12, quests: Array.from({ length: 8 }, (_, i) => ({ id: `q${i}`, done: Math.random() > 0.5 })) }, updatedAt: now });
  return out;
}

// Peak Postgres connections, sampled every 500 ms.
let peakConns = 0;
let dbPool: pg.Pool | null = null;
let sampler: ReturnType<typeof setInterval> | undefined;
if (process.env.DATABASE_URL) {
  dbPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  sampler = setInterval(() => {
    dbPool!
      .query<{ n: string }>("select count(*) as n from pg_stat_activity where datname = current_database() and backend_type = 'client backend'")
      .then((r) => (peakConns = Math.max(peakConns, Number(r.rows[0]!.n) - 1)))
      .catch(() => {});
  }, 500);
}

async function user(i: number, deadline: number) {
  const ip = `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
  const email = `load-${randomUUID()}@kairo.test`;
  const password = 'kx7-Qm2v-river-58'; // must pass the password policy (not built from the email)
  await sleep(Math.random() * RAMP_MS); // people don't all sign up in the same millisecond
  const reg = await call('register', '/v1/auth/register', { body: { email, password }, ip });
  if (reg.status !== 201) return;
  const login = await call('login', '/v1/auth/login', { body: { email, password }, ip });
  const token = (login.json?.accessToken as string | undefined) ?? (reg.json!.accessToken as string);
  let cursor = 0;
  let n = 0;
  while (Date.now() < deadline) {
    const res = await call('sync', '/v1/sync', { body: { since: cursor, changes: n % 3 === 0 ? changes(ROWS, Date.now()) : [] }, token, ip });
    if (typeof res.json?.cursor === 'number') cursor = res.json.cursor;
    if (n % 5 === 0) await call('me', '/v1/me', { token, ip });
    n++;
    await sleep(jitter(THINK));
  }
}

const pct = (sorted: number[], p: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]! : 0);

console.log(`Load test: ${USERS} users, ${DURATION_MS / 1000}s, think ${THINK} ms, ${ROWS} rows a sync, sign-ups over ${RAMP_MS / 1000}s -> ${base}`);
const started = Date.now();
await Promise.all(Array.from({ length: USERS }, (_, i) => user(i, started + DURATION_MS)));
const secs = (Date.now() - started) / 1000;
if (sampler) clearInterval(sampler);
await dbPool?.end();

let total = 0;
let errors = 0;
const rows = [...stats].map(([name, s]) => {
  const sorted = [...s.ms].sort((a, b) => a - b);
  total += s.ms.length;
  errors += s.errors;
  return {
    endpoint: name,
    requests: s.ms.length,
    'req/s': +(s.ms.length / secs).toFixed(1),
    'p50 ms': Math.round(pct(sorted, 50)),
    'p95 ms': Math.round(pct(sorted, 95)),
    'p99 ms': Math.round(pct(sorted, 99)),
    errors: s.errors,
    codes: [...s.codes].map(([c, n]) => `${c}:${n}`).join(' '),
  };
});
console.table(rows);
console.log(`Total ${total} requests in ${secs.toFixed(0)} s = ${(total / secs).toFixed(0)} req/s, ${errors} errors (${((errors / Math.max(1, total)) * 100).toFixed(2)}%)`);
if (dbPool) console.log(`Peak Postgres connections from the API: ${peakConns}`);
console.log('Clean up afterwards (local only):  delete from users where email like \'load-%@kairo.test\';');
