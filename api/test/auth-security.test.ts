import { createHash, randomUUID } from 'node:crypto';

import { and, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';
import { db, pool } from '../src/db/client.js';
import { loginThrottle, passwordResets, refreshTokens, users } from '../src/db/schema.js';
import { testOutbox } from '../src/lib/mailer.js';

let app: FastifyInstance;
let ip = 0;
/** Each call comes from its own IP unless one is given, so per-IP limits only bite where a test wants them. */
const post = (url: string, payload: object, opts: { token?: string; ip?: string } = {}) =>
  app.inject({
    method: 'POST',
    url,
    payload,
    remoteAddress: opts.ip ?? `10.0.${Math.floor(++ip / 250)}.${ip % 250}`,
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
  });

const PASSWORD = 'correct-horse-1';
async function newAccount() {
  const email = `sec-${randomUUID()}@kairo.test`;
  const res = await post('/v1/auth/register', { email, password: PASSWORD });
  expect(res.statusCode).toBe(201);
  const body = res.json();
  return { email, userId: body.user.id as string, accessToken: body.accessToken as string, refreshToken: body.refreshToken as string };
}
const mailsTo = (email: string) => testOutbox.filter((m) => m.to === email);
const lastCode = (email: string) => /(\d{6})/.exec(mailsTo(email).at(-1)!.text)![1]!;
/** Move this account's reset rows back in time, as if the cooldown had passed. */
const age = (userId: string, ms: number) =>
  pool.query(`update password_resets set created_at = created_at - ($2 || ' milliseconds')::interval where user_id = $1`, [userId, ms]);

beforeAll(async () => {
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('forgot password', () => {
  it('answers the same for unknown and known addresses and emails only real accounts', async () => {
    const a = await newAccount();
    const unknown = await post('/v1/auth/password/forgot', { email: `nobody-${randomUUID()}@kairo.test` });
    const known = await post('/v1/auth/password/forgot', { email: a.email });
    expect(unknown.statusCode).toBe(200);
    expect(known.statusCode).toBe(200);
    expect(unknown.body).toBe(known.body);
    const mail = mailsTo(a.email);
    expect(mail).toHaveLength(1);
    expect(mail[0]!.html).toContain(lastCode(a.email));
    expect(mail[0]!.subject).toMatch(/reset code/);
  });

  it('stores only a keyed hash of the code, never the code or its plain sha256', async () => {
    const a = await newAccount();
    await post('/v1/auth/password/forgot', { email: a.email });
    const code = lastCode(a.email);
    const row = await db.query.passwordResets.findFirst({ where: eq(passwordResets.userId, a.userId) });
    expect(row!.codeHash).not.toContain(code);
    expect(row!.codeHash).not.toBe(createHash('sha256').update(`${a.userId}:${code}`).digest('hex'));
    // Expires in about 10 minutes.
    const ttl = row!.expiresAt.getTime() - row!.createdAt.getTime();
    expect(ttl).toBeGreaterThan(9 * 60_000);
    expect(ttl).toBeLessThanOrEqual(10 * 60_000 + 1000);
  });

  it('keeps one live code, waits a minute between sends and sends at most 3 an hour', async () => {
    const a = await newAccount();
    await post('/v1/auth/password/forgot', { email: a.email });
    await post('/v1/auth/password/forgot', { email: a.email }); // inside the cooldown: nothing sent
    expect(mailsTo(a.email)).toHaveLength(1);

    for (let i = 0; i < 4; i++) {
      await age(a.userId, 61_000);
      await post('/v1/auth/password/forgot', { email: a.email });
    }
    expect(mailsTo(a.email)).toHaveLength(3);
    const live = await db.select().from(passwordResets).where(and(eq(passwordResets.userId, a.userId), isNull(passwordResets.usedAt)));
    expect(live).toHaveLength(1);
  });

  it('only the newest code works', async () => {
    const a = await newAccount();
    await post('/v1/auth/password/forgot', { email: a.email });
    const first = lastCode(a.email);
    await age(a.userId, 61_000);
    await post('/v1/auth/password/forgot', { email: a.email });
    const second = lastCode(a.email);
    if (first !== second) {
      expect((await post('/v1/auth/password/reset', { email: a.email, code: first, password: 'violet-anchor-27' })).statusCode).toBe(400);
    }
    expect((await post('/v1/auth/password/reset', { email: a.email, code: second, password: 'violet-anchor-27' })).statusCode).toBe(200);
  });

  it('per-IP limit: the 11th request in 15 minutes from one address is refused', async () => {
    const one = '203.0.113.7';
    for (let i = 0; i < 10; i++) expect((await post('/v1/auth/password/forgot', { email: `x${i}@kairo.test` }, { ip: one })).statusCode).toBe(200);
    const res = await post('/v1/auth/password/forgot', { email: 'x@kairo.test' }, { ip: one });
    expect(res.statusCode).toBe(429);
    expect(res.json().error).toBe('rate_limited');
  });
});

describe('reset password', () => {
  const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

  it('5 wrong codes kill the code, even the right one fails after', async () => {
    const a = await newAccount();
    await post('/v1/auth/password/forgot', { email: a.email });
    const code = lastCode(a.email);
    for (let i = 0; i < 5; i++) {
      const res = await post('/v1/auth/password/reset', { email: a.email, code: wrong(code), password: 'violet-anchor-27' });
      expect(res.json().error).toBe('invalid_code');
    }
    expect((await post('/v1/auth/password/reset', { email: a.email, code, password: 'violet-anchor-27' })).statusCode).toBe(400);
  });

  it('parallel guesses cannot get more than 5 tries', async () => {
    const a = await newAccount();
    await post('/v1/auth/password/forgot', { email: a.email });
    const code = lastCode(a.email);
    await Promise.all(Array.from({ length: 12 }, () => post('/v1/auth/password/reset', { email: a.email, code: wrong(code), password: 'violet-anchor-27' })));
    const row = await db.query.passwordResets.findFirst({ where: eq(passwordResets.userId, a.userId) });
    expect(row!.attempts).toBeLessThanOrEqual(5);
    expect((await post('/v1/auth/password/reset', { email: a.email, code, password: 'violet-anchor-27' })).statusCode).toBe(400);
  });

  it('an expired code fails', async () => {
    const a = await newAccount();
    await post('/v1/auth/password/forgot', { email: a.email });
    await db.update(passwordResets).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(passwordResets.userId, a.userId));
    expect((await post('/v1/auth/password/reset', { email: a.email, code: lastCode(a.email), password: 'violet-anchor-27' })).statusCode).toBe(400);
  });

  it('a weak new password is refused without using up the code', async () => {
    const a = await newAccount();
    await post('/v1/auth/password/forgot', { email: a.email });
    const res = await post('/v1/auth/password/reset', { email: a.email, code: lastCode(a.email), password: 'password123' });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('weak_password');
    const row = await db.query.passwordResets.findFirst({ where: eq(passwordResets.userId, a.userId) });
    expect(row!.attempts).toBe(0);
  });

  it('a good reset signs out every device, clears the sign-in lock and emails a notice', async () => {
    const a = await newAccount();
    for (let i = 0; i < 5; i++) await post('/v1/auth/login', { email: a.email, password: 'not-my-password-9' });
    await post('/v1/auth/password/forgot', { email: a.email });
    const res = await post('/v1/auth/password/reset', { email: a.email, code: lastCode(a.email), password: 'violet-anchor-27' });
    expect(res.statusCode).toBe(200);
    expect(res.json().user.hasPassword).toBe(true);
    expect((await post('/v1/auth/refresh', { refreshToken: a.refreshToken })).statusCode).toBe(401);
    const live = await db.select().from(refreshTokens).where(and(eq(refreshTokens.userId, a.userId), isNull(refreshTokens.revokedAt)));
    expect(live).toHaveLength(1); // only the session the reset just made
    expect((await post('/v1/auth/login', { email: a.email, password: 'violet-anchor-27' })).statusCode).toBe(200);
    expect(mailsTo(a.email).at(-1)!.subject).toBe('Your Kairo password was reset');
  });
});

describe('sign-in lockout', () => {
  it('locks an address after 5 wrong passwords, even for the right one, then lets it in after', async () => {
    const a = await newAccount();
    for (let i = 0; i < 5; i++) expect((await post('/v1/auth/login', { email: a.email, password: 'not-my-password-9' })).statusCode).toBe(401);
    const locked = await post('/v1/auth/login', { email: a.email, password: PASSWORD });
    expect(locked.statusCode).toBe(429);
    expect(locked.json().error).toBe('too_many_attempts');
    expect(Number(locked.headers['retry-after'])).toBeGreaterThan(0);

    await db.update(loginThrottle).set({ lockedUntil: new Date(Date.now() - 1000) }).where(eq(loginThrottle.email, a.email));
    expect((await post('/v1/auth/login', { email: a.email, password: PASSWORD })).statusCode).toBe(200);
    expect(await db.query.loginThrottle.findFirst({ where: eq(loginThrottle.email, a.email) })).toBeUndefined();
  });

  it('unknown addresses lock the same way, so the lock reveals nothing', async () => {
    const email = `ghost-${randomUUID()}@kairo.test`;
    for (let i = 0; i < 5; i++) await post('/v1/auth/login', { email, password: 'not-my-password-9' });
    expect((await post('/v1/auth/login', { email, password: 'not-my-password-9' })).json().error).toBe('too_many_attempts');
  });

  it('each lock after the first is longer', async () => {
    const a = await newAccount();
    for (let i = 0; i < 5; i++) await post('/v1/auth/login', { email: a.email, password: 'not-my-password-9' });
    const first = (await db.query.loginThrottle.findFirst({ where: eq(loginThrottle.email, a.email) }))!.lockedUntil!.getTime();
    await db.update(loginThrottle).set({ lockedUntil: new Date(Date.now() - 1000) }).where(eq(loginThrottle.email, a.email));
    await post('/v1/auth/login', { email: a.email, password: 'not-my-password-9' });
    const second = (await db.query.loginThrottle.findFirst({ where: eq(loginThrottle.email, a.email) }))!.lockedUntil!.getTime();
    expect(second - Date.now()).toBeGreaterThan(first - Date.now() + 30_000);
  });

  it('refuses huge passwords before hashing them', async () => {
    const res = await post('/v1/auth/login', { email: 'big@kairo.test', password: 'x'.repeat(10_000) });
    expect(res.statusCode).toBe(400);
  });
});

describe('password strength and change', () => {
  it('sign-up refuses weak and common passwords with a reason', async () => {
    for (const weak of ['short1', 'password1234', '1234567890', 'kairo2026!!']) {
      const res = await post('/v1/auth/register', { email: `w-${randomUUID()}@kairo.test`, password: weak });
      expect(res.statusCode, weak).toBe(400);
      expect(res.json().message).toBeTruthy();
    }
  });

  it('change password checks strength, signs out other devices and emails a notice', async () => {
    const a = await newAccount();
    const weak = await post('/v1/me/password', { currentPassword: PASSWORD, newPassword: 'qwertyuiop' }, { token: a.accessToken });
    expect(weak.json().error).toBe('weak_password');
    const ok = await post('/v1/me/password', { currentPassword: PASSWORD, newPassword: 'violet-anchor-27' }, { token: a.accessToken });
    expect(ok.statusCode).toBe(200);
    expect((await post('/v1/auth/refresh', { refreshToken: a.refreshToken })).statusCode).toBe(401);
    expect(mailsTo(a.email).at(-1)!.subject).toBe('Your Kairo password was changed');
  });
});

describe('headers', () => {
  it('auth answers are never cached and carry the security headers', async () => {
    const a = await newAccount();
    const res = await post('/v1/auth/login', { email: a.email, password: PASSWORD });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toMatch(/max-age=31536000/);
    expect(res.headers['content-security-policy']).toMatch(/default-src 'none'/);
  });

  it('rows are cleaned up with the account', async () => {
    const a = await newAccount();
    await post('/v1/auth/password/forgot', { email: a.email });
    await db.delete(users).where(eq(users.id, a.userId));
    expect(await db.query.passwordResets.findFirst({ where: eq(passwordResets.userId, a.userId) })).toBeUndefined();
  });
});
