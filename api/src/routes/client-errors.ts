import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { recordClientError } from '../lib/metrics.js';

const ErrorReport = z.object({
  message: z.string().max(500),
  stack: z.string().max(4000).optional(),
  fatal: z.boolean().default(false),
  where: z.string().max(100).optional(),
  version: z.string().max(120).optional(),
  platform: z.string().max(20).optional(),
});

/**
 * Crash reports from the app (JavaScript errors and screens that failed to draw). Written to the
 * server log as `client_error` so `docker compose logs api | grep client_error` lists them. No user
 * content is sent: only the error text, its stack, the app version and the platform.
 */
export const clientErrorRoutes: FastifyPluginAsync = async (app) => {
  app.post('/client-errors', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const r = ErrorReport.parse(req.body);
    recordClientError({ message: r.message, fatal: r.fatal, where: r.where, version: r.version, platform: r.platform });
    req.log.error({ client_error: r }, `client_error ${r.fatal ? 'FATAL ' : ''}${r.message}`);
    return reply.code(204).send();
  });
};
