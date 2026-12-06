/**
 * In-memory request metrics for the admin dashboard: counts, errors and latency per route since the
 * API started, plus hourly totals for the last 24 hours. Nothing about the user is kept (no ids, no
 * IPs, no bodies), only the route pattern, the status code and how long it took. Resets on restart.
 */

type RouteStat = { count: number; c4xx: number; c5xx: number; ms: number[]; next: number };
type Hour = { start: number; count: number; c5xx: number; totalMs: number };

const SAMPLES = 500; // latency samples kept per route (a ring), enough for stable p95s
const HOURS = 24;
const RECENT_ERRORS = 50;

const routes = new Map<string, RouteStat>();
const hours: Hour[] = [];
const startedAt = Date.now();

export type ClientErrorNote = { at: string; message: string; fatal: boolean; where?: string; version?: string; platform?: string };
const clientErrors: ClientErrorNote[] = [];
let clientErrorTotal = 0;

export function recordRequest(route: string, status: number, ms: number, now = Date.now()) {
  let r = routes.get(route);
  if (!r) routes.set(route, (r = { count: 0, c4xx: 0, c5xx: 0, ms: [], next: 0 }));
  r.count++;
  if (status >= 500) r.c5xx++;
  else if (status >= 400) r.c4xx++;
  if (r.ms.length < SAMPLES) r.ms.push(ms);
  else r.ms[r.next] = ms;
  r.next = (r.next + 1) % SAMPLES;

  const start = now - (now % 3_600_000);
  let h = hours[hours.length - 1];
  if (!h || h.start !== start) {
    hours.push((h = { start, count: 0, c5xx: 0, totalMs: 0 }));
    while (hours.length > HOURS) hours.shift();
  }
  h.count++;
  h.totalMs += ms;
  if (status >= 500) h.c5xx++;
}

export function recordClientError(e: Omit<ClientErrorNote, 'at'>) {
  clientErrorTotal++;
  clientErrors.unshift({ at: new Date().toISOString(), ...e, message: e.message.slice(0, 200) });
  clientErrors.length = Math.min(clientErrors.length, RECENT_ERRORS);
}

const pct = (sorted: number[], p: number) => (sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]) : 0);

export function metricsSnapshot() {
  const perRoute = [...routes.entries()]
    .map(([route, r]) => {
      const s = [...r.ms].sort((a, b) => a - b);
      return { route, count: r.count, c4xx: r.c4xx, c5xx: r.c5xx, p50: pct(s, 50), p95: pct(s, 95), p99: pct(s, 99) };
    })
    .sort((a, b) => b.count - a.count);
  const total = perRoute.reduce((n, r) => n + r.count, 0);
  const c5xx = perRoute.reduce((n, r) => n + r.c5xx, 0);
  return {
    startedAt: new Date(startedAt).toISOString(),
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    requests: total,
    errors5xx: c5xx,
    errorRate: total ? c5xx / total : 0,
    routes: perRoute,
    hourly: hours.map((h) => ({ hour: new Date(h.start).toISOString(), count: h.count, c5xx: h.c5xx, avgMs: h.count ? Math.round(h.totalMs / h.count) : 0 })),
    clientErrors: { sinceStart: clientErrorTotal, recent: clientErrors },
  };
}

/** Tests only. */
export function resetMetrics() {
  routes.clear();
  hours.length = 0;
  clientErrors.length = 0;
  clientErrorTotal = 0;
}
