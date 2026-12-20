import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db/client.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('GET /v1/app-config', () => {
  it('is public and forces nobody by default', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/app-config' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ android: { minBuild: 0 } });
    expect(res.headers['cache-control']).toMatch(/max-age=300/);
  });

  it('serves ANDROID_MIN_BUILD, so a critical fix can force an update without a new app build', async () => {
    const before = config.ANDROID_MIN_BUILD;
    config.ANDROID_MIN_BUILD = 42;
    try {
      expect((await app.inject({ method: 'GET', url: '/v1/app-config' })).json()).toEqual({ android: { minBuild: 42 } });
    } finally {
      config.ANDROID_MIN_BUILD = before;
    }
  });
});
