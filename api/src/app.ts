import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import { sql } from 'drizzle-orm';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { ZodError } from 'zod';

import { config, isProd } from './config.js';
import { db } from './db/client.js';
import { recordRequest } from './lib/metrics.js';
import { adminRoutes } from './routes/admin.js';
import { chatRoutes } from './routes/chat.js';
import { appConfigRoutes } from './routes/app-config.js';
import { clientErrorRoutes } from './routes/client-errors.js';
import { authRoutes } from './routes/auth.js';
import { billingRoutes } from './routes/billing.js';
import { journalRoutes } from './routes/journal.js';
import { foodRoutes } from './routes/food.js';
import { moneyRoutes } from './routes/money.js';
import { reportRoutes } from './routes/report.js';
import { meRoutes } from './routes/me.js';
import { planRoutes } from './routes/plans.js';
import { syncRoutes } from './routes/sync.js';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string };
    user: { sub: string };
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

/** Rate-limit key: the account for a valid access token, else the client IP. Exported for tests. */
export function rateKey(app: FastifyInstance, req: FastifyRequest): string {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    try {
      const { sub } = app.jwt.verify<{ sub: string }>(auth.slice(7));
      if (sub) return `u:${sub}`;
    } catch {
      // Expired or forged token: fall back to the IP.
    }
  }
  return `ip:${req.ip}`;
}

export async function buildApp() {
  const app = Fastify({
    logger:
      config.NODE_ENV === 'test'
        ? false
        : {
            level: isProd ? 'info' : 'debug',
            redact: {
            // Belt and braces: Fastify doesn't log bodies itself, but nothing secret may ever reach a log line.
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'body.password',
              'body.currentPassword',
              'body.newPassword',
              'body.code',
              'body.refreshToken',
              'body.accessToken',
              'body.idToken',
              'body.text',
              'body.messages',
            ],
            censor: '[redacted]',
          },
        },
    trustProxy: true,
    bodyLimit: 1024 * 1024,
  });

  // JSON-only API: the strictest defaults fit (no framing, no sniffing, no referrer, HSTS for 1 year).
  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    referrerPolicy: { policy: 'no-referrer' },
    hsts: { maxAge: 31_536_000, includeSubDomains: true },
  });
  await app.register(cors, { origin: config.CORS_ORIGINS === '*' ? true : config.CORS_ORIGINS.split(','), methods: ['GET', 'POST', 'PUT', 'DELETE'] });
  // Signed-in requests are limited per account, everything else per IP. Mobile carriers put many phones
  // behind one IP (CGNAT), so a per-IP limit alone would throttle unrelated users together at scale.
  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
    keyGenerator: (req) => rateKey(app, req),
    // One friendly shape for every limit (the error handler below passes it through).
    errorResponseBuilder: (_req, ctx) =>
      Object.assign(new Error(`Too many tries. Please wait ${ctx.after} and try again.`), { statusCode: 429, code: 'rate_limited' }),
  });
  await app.register(jwt, { secret: config.JWT_SECRET });

  app.decorate('authenticate', async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: 'unauthorized', message: 'Sign in again' });
    }
  });

  app.setErrorHandler((err: Error & { statusCode?: number }, req, reply) => {
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: 'validation', message: err.issues[0]?.message ?? 'Invalid input', issues: err.issues });
    }
    const status = err.statusCode ?? 500;
    if (status >= 500) req.log.error(err);
    if (status === 429) return reply.code(429).send({ error: 'rate_limited', message: err.message });
    return reply.code(status).send({ error: status >= 500 ? 'server_error' : 'bad_request', message: status >= 500 ? 'Something went wrong' : err.message });
  });

  // Route pattern (never the raw URL, which can carry ids), status and time: feeds the admin dashboard.
  app.addHook('onResponse', async (req, reply) => {
    const pattern = req.routeOptions.url;
    recordRequest(pattern ? `${req.method} ${pattern}` : 'unmatched', reply.statusCode, reply.elapsedTime);
  });

  app.get('/health', async (_req, reply) => {
    try {
      await db.execute(sql`select 1`);
      return { ok: true };
    } catch {
      return reply.code(503).send({ ok: false });
    }
  });

  await app.register(authRoutes, { prefix: '/v1/auth' });
  await app.register(meRoutes, { prefix: '/v1' });
  await app.register(planRoutes, { prefix: '/v1' });
  await app.register(syncRoutes, { prefix: '/v1' });
  await app.register(journalRoutes, { prefix: '/v1' });
  await app.register(billingRoutes, { prefix: '/v1' });
  await app.register(moneyRoutes, { prefix: '/v1' });
  await app.register(foodRoutes, { prefix: '/v1' });
  await app.register(reportRoutes, { prefix: '/v1' });
  await app.register(chatRoutes, { prefix: '/v1' });
  await app.register(clientErrorRoutes, { prefix: '/v1' });
  await app.register(appConfigRoutes, { prefix: '/v1' });
  await app.register(adminRoutes);

  return app;
}
