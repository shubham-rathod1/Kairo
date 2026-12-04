import { randomUUID } from 'node:crypto';

import type { FastifyInstance } from 'fastify';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db/client.js';
import { setGoogleKeys } from '../src/lib/google.js';

let app: FastifyInstance;
let sign: (claims: Record<string, unknown>, opts?: { aud?: string; iss?: string; exp?: string }) => Promise<string>;
let foreign: Awaited<ReturnType<typeof generateKeyPair>>;
const AUD = 'test-web-client.apps.googleusercontent.com';

beforeAll(async () => {
  config.GOOGLE_CLIENT_IDS = [AUD];
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  foreign = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' };
  setGoogleKeys(createLocalJWKSet({ keys: [jwk] }));
  sign = (claims, opts = {}) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(opts.iss ?? 'https://accounts.google.com')
      .setAudience(opts.aud ?? AUD)
      .setIssuedAt()
      .setExpirationTime(opts.exp ?? '5m')
      .sign(privateKey);
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

// A fresh client IP per call so the strict auth rate limit (10 a minute per IP) doesn't trip mid-file.
let ip = 0;
const post = (url: string, payload: object, token?: string) =>
  app.inject({ method: 'POST', url, payload, remoteAddress: `10.9.0.${++ip}`, headers: token ? { authorization: `Bearer ${token}` } : {} });
const google = (idToken: string) => post('/v1/auth/google', { idToken });

describe('google sign-in', () => {
  it('creates an account, then signs the same Google user back in', async () => {
    const sub = randomUUID();
    const email = `G-${sub}@Gmail.test`;
    const first = await google(await sign({ sub, email, email_verified: true }));
    expect(first.statusCode).toBe(201);
    const body = first.json();
    expect(body.created).toBe(true);
    expect(body.user.email).toBe(email.toLowerCase());
    expect(body.user.hasPassword).toBe(false);
    expect(body.accessToken).toBeTruthy();

    const again = await google(await sign({ sub, email, email_verified: true }));
    expect(again.statusCode).toBe(200);
    expect(again.json().user.id).toBe(body.user.id);

    // No password yet: email login points to Google instead of a generic error.
    const login = await post('/v1/auth/login', { email, password: 'whatever-123' });
    expect(login.statusCode).toBe(401);
    expect(login.json().error).toBe('use_google');

    // A Google-only account can set a password without a current one, then use it.
    const set = await post('/v1/me/password', { newPassword: 'fresh-pass-1' }, body.accessToken);
    expect(set.statusCode).toBe(200);
    expect((await post('/v1/auth/login', { email, password: 'fresh-pass-1' })).statusCode).toBe(200);
  });

  it('links Google to an existing email account and retires the old password and sessions', async () => {
    const email = `link-${randomUUID()}@gmail.test`;
    const reg = (await post('/v1/auth/register', { email, password: 'squatter-pass-1' })).json();
    const res = await google(await sign({ sub: randomUUID(), email, email_verified: true }));
    expect(res.statusCode).toBe(200);
    expect(res.json().user.id).toBe(reg.user.id);
    expect(res.json().user.hasPassword).toBe(false);
    expect((await post('/v1/auth/login', { email, password: 'squatter-pass-1' })).statusCode).toBe(401);
    expect((await post('/v1/auth/refresh', { refreshToken: reg.refreshToken })).statusCode).toBe(401);
  });

  it('rejects unverified emails, wrong audience, wrong issuer, expired and forged tokens', async () => {
    const claims = { sub: randomUUID(), email: `x-${randomUUID()}@gmail.test`, email_verified: true };
    expect((await google(await sign({ ...claims, email_verified: false }))).statusCode).toBe(401);
    expect((await google(await sign(claims, { aud: 'someone-elses-app' }))).statusCode).toBe(401);
    expect((await google(await sign(claims, { iss: 'https://evil.example' }))).statusCode).toBe(401);
    expect((await google(await sign(claims, { exp: '-10m' }))).statusCode).toBe(401);
    const forged = await new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuer('https://accounts.google.com').setAudience(AUD).setExpirationTime('5m').sign(foreign.privateKey);
    expect((await google(forged)).statusCode).toBe(401);
    expect((await google('not-a-jwt-at-all-but-long-enough')).statusCode).toBe(401);
  });

  it('deletes a Google-only account after typing DELETE', async () => {
    const s = (await google(await sign({ sub: randomUUID(), email: `d-${randomUUID()}@gmail.test`, email_verified: true }))).json();
    const del = (payload: object) => app.inject({ method: 'DELETE', url: '/v1/me', payload, headers: { authorization: `Bearer ${s.accessToken}` } });
    expect((await del({ confirm: 'nope' })).statusCode).toBe(400);
    expect((await del({ confirm: 'delete' })).statusCode).toBe(204);
  });

  it('is off when no client id is configured', async () => {
    const saved = config.GOOGLE_CLIENT_IDS;
    config.GOOGLE_CLIENT_IDS = [];
    try {
      expect((await google(await sign({ sub: randomUUID(), email: 'off@gmail.test', email_verified: true }))).statusCode).toBe(503);
    } finally {
      config.GOOGLE_CLIENT_IDS = saved;
    }
  });
});
