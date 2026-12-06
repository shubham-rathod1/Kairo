import { createHash, timingSafeEqual } from 'node:crypto';

import type { FastifyPluginAsync, FastifyRequest } from 'fastify';

import { config } from '../config.js';
import { pool } from '../db/client.js';
import { metricsSnapshot } from '../lib/metrics.js';

/**
 * Owner-only dashboard: product numbers from the database plus API health from lib/metrics.
 * Everything is counted from data the app already stores for its own features (accounts, sign-in
 * sessions, synced logs, AI usage); there is no tracking SDK and nothing new is collected.
 * Off (404) unless ADMIN_TOKEN is set. Docs: docs/ops.md.
 */

const sha = (s: string) => createHash('sha256').update(s).digest();
function allowed(req: FastifyRequest): boolean {
  const token = config.ADMIN_TOKEN;
  const auth = req.headers.authorization;
  if (!token || !auth?.startsWith('Bearer ')) return false;
  return timingSafeEqual(sha(auth.slice(7)), sha(token));
}

const num = (v: unknown) => Number(v ?? 0);

/** "Active" on a day = refreshed a sign-in session or synced anything that day (UTC). */
const ACTIVE_DAYS = `
  SELECT user_id, created_at::date AS day FROM refresh_tokens WHERE created_at >= now() - interval '30 days'
  UNION
  SELECT user_id, to_timestamp(server_seen_at / 1000.0)::date FROM records WHERE server_seen_at >= (extract(epoch FROM now() - interval '30 days') * 1000)::bigint`;

export async function productStats() {
  const q = async (text: string) => (await pool.query(text)).rows;
  const [users] = await q(`
    SELECT count(*) AS total,
      count(*) FILTER (WHERE created_at >= now() - interval '1 day') AS new_24h,
      count(*) FILTER (WHERE created_at >= now() - interval '7 days') AS new_7d,
      count(*) FILTER (WHERE created_at >= now() - interval '30 days') AS new_30d,
      count(*) FILTER (WHERE google_sub IS NOT NULL) AS google,
      count(*) FILTER (WHERE plan = 'pro' OR pro_until > now()) AS pro
    FROM users`);
  const [active] = await q(`
    WITH a AS (${ACTIVE_DAYS})
    SELECT count(DISTINCT user_id) FILTER (WHERE day = current_date) AS dau,
      count(DISTINCT user_id) FILTER (WHERE day > current_date - 7) AS wau,
      count(DISTINCT user_id) AS mau FROM a`);
  const daily = await q(`
    WITH d AS (SELECT generate_series(current_date - 29, current_date, interval '1 day')::date AS day),
      a AS (${ACTIVE_DAYS})
    SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
      (SELECT count(*) FROM users u WHERE u.created_at::date = d.day) AS signups,
      (SELECT count(DISTINCT user_id) FROM a WHERE a.day = d.day) AS active
    FROM d ORDER BY d.day`);
  // Of the people who signed up 8 to 37 days ago, how many came back in the last 7 days.
  const [retention] = await q(`
    WITH c AS (SELECT id FROM users WHERE created_at < now() - interval '8 days' AND created_at >= now() - interval '37 days'),
      a AS (${ACTIVE_DAYS})
    SELECT (SELECT count(*) FROM c) AS cohort,
      (SELECT count(DISTINCT a.user_id) FROM a JOIN c ON c.id = a.user_id WHERE a.day > current_date - 7) AS returned`);
  const features = await q(`
    SELECT kind AS feature, count(*) AS items, count(DISTINCT user_id) AS users FROM records
    WHERE server_seen_at >= (extract(epoch FROM now() - interval '30 days') * 1000)::bigint AND NOT deleted GROUP BY kind
    UNION ALL
    SELECT 'journal', count(*), count(DISTINCT user_id) FROM journal_entries WHERE created_at >= now() - interval '30 days'
    UNION ALL
    SELECT 'plans built', count(*), count(DISTINCT user_id) FROM plans WHERE created_at >= now() - interval '30 days'
    ORDER BY users DESC`);
  const ai = await q(`
    SELECT job, count(*) AS calls, count(*) FILTER (WHERE outcome <> 'ok') AS fallbacks, count(DISTINCT user_id) AS users,
      round(sum(cost_micros) / 1e6, 4) AS cost_usd
    FROM ai_usage WHERE created_at >= date_trunc('month', now()) GROUP BY job ORDER BY calls DESC`);
  return {
    users: Object.fromEntries(Object.entries(users).map(([k, v]) => [k, num(v)])),
    active: { dau: num(active.dau), wau: num(active.wau), mau: num(active.mau) },
    retention: { cohort: num(retention.cohort), returned: num(retention.returned) },
    daily: daily.map((d) => ({ day: d.day, signups: num(d.signups), active: num(d.active) })),
    features30d: features.map((f) => ({ feature: f.feature, items: num(f.items), users: num(f.users) })),
    aiThisMonth: ai.map((a) => ({ job: a.job, calls: num(a.calls), fallbacks: num(a.fallbacks), users: num(a.users), costUsd: num(a.cost_usd) })),
  };
}

export const adminRoutes: FastifyPluginAsync = async (app) => {
  const limit = { rateLimit: { max: 30, timeWindow: '1 minute' } };

  app.get('/v1/admin/stats', { config: limit }, async (req, reply) => {
    if (!config.ADMIN_TOKEN) return reply.code(404).send({ error: 'not_found', message: 'Not found' });
    if (!allowed(req)) return reply.code(401).send({ error: 'unauthorized', message: 'Wrong admin token' });
    reply.header('cache-control', 'no-store');
    return { generatedAt: new Date().toISOString(), product: await productStats(), api: metricsSnapshot() };
  });

  app.get('/admin', { config: limit }, async (_req, reply) => {
    if (!config.ADMIN_TOKEN) return reply.code(404).send({ error: 'not_found', message: 'Not found' });
    return reply
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('content-security-policy', PAGE_CSP)
      .send(PAGE);
  });
};

// The page is static: the token is typed in the browser, kept in sessionStorage, and sent only to /v1/admin/stats.
const SCRIPT = `
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const table = (rows, cols) => rows.length
  ? '<table><tr>' + cols.map((c) => '<th>' + esc(c[1]) + '</th>').join('') + '</tr>' +
    rows.map((r) => '<tr>' + cols.map((c) => '<td>' + esc(r[c[0]]) + '</td>').join('') + '</tr>').join('') + '</table>'
  : '<p class="muted">Nothing yet.</p>';
const tile = (label, value) => '<div class="tile"><b>' + esc(value) + '</b><span>' + esc(label) + '</span></div>';
function bars(rows, key) {
  const max = Math.max(1, ...rows.map((r) => r[key]));
  return '<div class="bars">' + rows.map((r) => '<div title="' + esc(r.day + ': ' + r[key]) + '" style="height:' +
    Math.max(2, Math.round((r[key] / max) * 100)) + '%"></div>').join('') + '</div>';
}
async function load() {
  const token = sessionStorage.getItem('kairo-admin');
  if (!token) { $('#login').hidden = false; $('#out').hidden = true; return; }
  const res = await fetch('/v1/admin/stats', { headers: { authorization: 'Bearer ' + token } });
  if (res.status === 401) { sessionStorage.removeItem('kairo-admin'); $('#err').textContent = 'Wrong token.'; return load(); }
  const d = await res.json();
  const p = d.product, a = d.api;
  const ret = p.retention.cohort ? Math.round((100 * p.retention.returned) / p.retention.cohort) + '%' : 'n/a';
  $('#login').hidden = true; $('#out').hidden = false;
  $('#out').innerHTML =
    '<p class="muted">Updated ' + esc(new Date(d.generatedAt).toLocaleString()) + '. Days are UTC.</p>' +
    '<h2>People</h2><div class="tiles">' + tile('accounts', p.users.total) + tile('new today', p.users.new_24h) +
    tile('new 7 days', p.users.new_7d) + tile('active today', p.active.dau) + tile('active 7 days', p.active.wau) +
    tile('active 30 days', p.active.mau) + tile('Pro', p.users.pro) + tile('week-2 return', ret) + '</div>' +
    '<h3>Sign-ups per day (30 days)</h3>' + bars(p.daily, 'signups') +
    '<h3>Active people per day (30 days)</h3>' + bars(p.daily, 'active') +
    '<h2>Feature use (30 days)</h2>' + table(p.features30d, [['feature', 'Feature'], ['users', 'People'], ['items', 'Items']]) +
    '<h2>AI this month</h2>' + table(p.aiThisMonth, [['job', 'Job'], ['calls', 'Calls'], ['fallbacks', 'Fallbacks'], ['users', 'People'], ['costUsd', 'Cost $']]) +
    '<h2>API since last restart</h2><div class="tiles">' + tile('requests', a.requests) + tile('server errors', a.errors5xx) +
    tile('error rate', (a.errorRate * 100).toFixed(2) + '%') + tile('up (hours)', (a.uptimeSeconds / 3600).toFixed(1)) +
    tile('app crashes', a.clientErrors.sinceStart) + '</div>' +
    '<h3>Per hour (UTC)</h3>' + table(a.hourly.slice().reverse(), [['hour', 'Hour'], ['count', 'Requests'], ['c5xx', '5xx'], ['avgMs', 'Avg ms']]) +
    '<h3>Endpoints (latency in ms)</h3>' + table(a.routes, [['route', 'Route'], ['count', 'Calls'], ['c4xx', '4xx'], ['c5xx', '5xx'], ['p50', 'p50'], ['p95', 'p95'], ['p99', 'p99']]) +
    '<h3>Latest app errors</h3>' + table(a.clientErrors.recent, [['at', 'When'], ['message', 'Error'], ['where', 'Where'], ['version', 'Version'], ['fatal', 'Fatal']]);
}
$('#go').addEventListener('click', () => { sessionStorage.setItem('kairo-admin', $('#token').value.trim()); load(); });
$('#refresh').addEventListener('click', load);
load();
`;
const STYLE = `
body{font:15px/1.45 system-ui,sans-serif;margin:0 auto;max-width:980px;padding:20px;color:#1b1b1b;background:#faf8f3}
h1{font-size:22px;margin:0 0 12px}h2{font-size:17px;margin:28px 0 8px}h3{font-size:14px;margin:18px 0 6px;color:#555}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
.tile{background:#fff;border:1px solid #e6e0d2;border-radius:10px;padding:10px}.tile b{display:block;font-size:22px}.tile span{color:#666;font-size:12px}
.bars{display:flex;align-items:flex-end;gap:2px;height:90px;background:#fff;border:1px solid #e6e0d2;border-radius:10px;padding:8px}
.bars div{flex:1;background:#c9a227;border-radius:2px 2px 0 0}
table{border-collapse:collapse;width:100%;background:#fff;font-size:13px}th,td{border-bottom:1px solid #eee;padding:5px 8px;text-align:left}
.muted{color:#777}button,input{font:inherit;padding:7px 10px;border-radius:8px;border:1px solid #ccc}button{background:#1b1b1b;color:#fff;cursor:pointer}
`;
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Kairo admin</title><style>${STYLE}</style></head><body>
<h1>Kairo admin <button id="refresh">Refresh</button></h1>
<div id="login" hidden><p>Admin token (ADMIN_TOKEN from the server .env):</p><input id="token" type="password" size="40" autocomplete="off"> <button id="go">Open</button><p id="err" class="muted"></p></div>
<div id="out" hidden></div>
<script>${SCRIPT}</script></body></html>`;
const hash = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
const PAGE_CSP = `default-src 'none'; script-src ${hash(SCRIPT)}; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;
