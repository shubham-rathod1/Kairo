import type { FastifyPluginAsync } from 'fastify';

import { config } from '../config.js';

/**
 * Public, tiny and cacheable for a few minutes: what the app must know before anything else, today only
 * the oldest Android build allowed (force-update switch). Read before sign-in, so it needs no token.
 */
export const appConfigRoutes: FastifyPluginAsync = async (app) => {
  app.get('/app-config', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (_req, reply) => {
    reply.header('cache-control', 'public, max-age=300');
    return { android: { minBuild: config.ANDROID_MIN_BUILD } };
  });
};
