import { hash, verify } from '@node-rs/argon2';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import { z } from 'zod';

import { config } from '../config.js';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { passwordChangedEmail, resetCodeEmail, type PasswordChange } from '../lib/emails.js';
import { verifyGoogleIdToken } from '../lib/google.js';
import { createMailer, type Mailer } from '../lib/mailer.js';
import { AnyPassword, PASSWORD_MAX, passwordProblem } from '../lib/password-policy.js';
import { clearLoginFailures, consumeResetCode, issueResetCode, loginLockMinutes, RESET, recordLoginFailure } from '../services/auth-guard.js';
import { issueSession, revokeAllForUser, revokeRefresh, rotateRefresh } from '../services/auth.js';

const Email = z.string().trim().toLowerCase().max(254, 'That email is too long').email('Enter a valid email');
/** A new password: bounded here, then checked by passwordProblem (length, common, guessable). */
export const NewPassword = z.string().max(PASSWORD_MAX * 2, 'Password is too long');
const RefreshBody = z.object({ refreshToken: z.string().min(20).max(200) });

/** Precomputed hash so unknown emails take as long as known ones (no account enumeration by timing). */
const DUMMY_HASH = await hash('kairo-timing-equaliser');

/** 400 with the reason when a new password is too weak; null when it's fine. */
export function rejectWeakPassword(reply: FastifyReply, password: string, email?: string) {
  const problem = passwordProblem(password, email);
  return problem ? reply.code(400).send({ error: 'weak_password', message: problem }) : null;
}

/**
 * Tell the account owner their password changed. Sent in the background: a slow mail service must not
 * hold up the response, and the mailer logs its own failures.
 */
export function notifyPasswordChange(mailer: Mailer, email: string, kind: PasswordChange) {
  void mailer.send(email, passwordChangedEmail(kind, new Date())).catch(() => {});
}

type UserRow = typeof users.$inferSelect;

export const publicUser = (u: Pick<UserRow, 'id' | 'email' | 'plan' | 'createdAt' | 'passwordHash'>) => ({
  id: u.id,
  email: u.email,
  plan: u.plan,
  createdAt: u.createdAt,
  hasPassword: u.passwordHash != null,
});

export const authRoutes: FastifyPluginAsync = async (app) => {
  const mailer = createMailer(app.log);
  const strict = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };
  // Per IP on top of the per-email limits in auth-guard. Generous enough for many phones behind one
  // carrier IP; the per-email limits are what stop guessing.
  const forgotLimit = { config: { rateLimit: { max: 10, timeWindow: '15 minutes', keyGenerator: (req: { ip: string }) => `forgot:${req.ip}` } } };
  const resetLimit = { config: { rateLimit: { max: 20, timeWindow: '15 minutes', keyGenerator: (req: { ip: string }) => `reset:${req.ip}` } } };

  // Auth answers carry tokens: never let a proxy or the device cache them.
  app.addHook('onSend', async (_req, reply) => {
    reply.header('cache-control', 'no-store');
  });

  app.post('/register', strict, async (req, reply) => {
    const body = z.object({ email: Email, password: NewPassword }).parse(req.body);
    if (rejectWeakPassword(reply, body.password, body.email)) return reply;
    const existing = await db.query.users.findFirst({ where: eq(users.email, body.email) });
    if (existing) return reply.code(409).send({ error: 'email_taken', message: 'An account with this email already exists' });
    const [user] = await db.insert(users).values({ email: body.email, passwordHash: await hash(body.password) }).returning();
    const session = await issueSession(app, user!.id, req.headers['user-agent']);
    return reply.code(201).send({ user: publicUser(user!), ...session });
  });

  app.post('/login', strict, async (req, reply) => {
    const body = z.object({ email: Email, password: AnyPassword }).parse(req.body);
    // Locked addresses are refused before the password is checked, known or unknown alike.
    const locked = await loginLockMinutes(body.email);
    if (locked) {
      return reply
        .code(429)
        .header('retry-after', String(locked * 60))
        .send({ error: 'too_many_attempts', message: `Too many sign-in attempts. Try again in ${locked} minute${locked === 1 ? '' : 's'}, or use Forgot password.` });
    }
    const user = await db.query.users.findFirst({ where: eq(users.email, body.email) });
    const ok = await verify(user?.passwordHash ?? DUMMY_HASH, body.password);
    if (user && !user.passwordHash) {
      return reply.code(401).send({ error: 'use_google', message: 'This account signs in with Google. Tap Continue with Google, or use Forgot password to set a password.' });
    }
    if (!user || !ok) {
      await recordLoginFailure(body.email);
      return reply.code(401).send({ error: 'invalid_credentials', message: 'Email or password is incorrect' });
    }
    await clearLoginFailures(body.email);
    const session = await issueSession(app, user.id, req.headers['user-agent']);
    return { user: publicUser(user), ...session };
  });

  /**
   * Sign in or sign up with Google. The app sends the ID token from native Google sign-in; we check it with
   * Google's keys, then find the account by Google id, else by the verified email, else create one.
   */
  app.post('/google', strict, async (req, reply) => {
    const { idToken } = z.object({ idToken: z.string().min(20).max(4096) }).parse(req.body);
    if (!config.GOOGLE_CLIENT_IDS.length) return reply.code(503).send({ error: 'google_disabled', message: 'Google sign-in is not available yet' });
    const g = await verifyGoogleIdToken(idToken, config.GOOGLE_CLIENT_IDS);
    if (!g) return reply.code(401).send({ error: 'invalid_google_token', message: 'Google sign-in failed, please try again' });

    let user = await db.query.users.findFirst({ where: eq(users.googleSub, g.sub) });
    let created = false;
    if (!user) {
      const byEmail = await db.query.users.findFirst({ where: eq(users.email, g.email) });
      if (byEmail && !byEmail.googleSub) {
        // Linking Google to an email+password account. Kairo never verified that email, so someone else could
        // have registered it first. Google has verified it, so the Google owner wins: the old password and
        // every old session stop working. They can set a new password later (Settings or Forgot password).
        [user] = await db.update(users).set({ googleSub: g.sub, passwordHash: null, updatedAt: new Date() }).where(eq(users.id, byEmail.id)).returning();
        await revokeAllForUser(byEmail.id);
      } else if (byEmail) {
        // The email belongs to an account linked to a different Google id (the address was recycled).
        return reply.code(409).send({ error: 'email_taken', message: 'An account with this email already exists' });
      } else {
        [user] = await db.insert(users).values({ email: g.email, googleSub: g.sub }).onConflictDoNothing().returning();
        created = !!user;
        // Lost a race with a second tap: the other request created it.
        user ??= await db.query.users.findFirst({ where: eq(users.googleSub, g.sub) });
      }
    }
    if (!user) return reply.code(409).send({ error: 'email_taken', message: 'An account with this email already exists' });
    const session = await issueSession(app, user.id, req.headers['user-agent']);
    return reply.code(created ? 201 : 200).send({ user: publicUser(user), created, ...session });
  });

  app.post('/refresh', async (req, reply) => {
    const { refreshToken } = RefreshBody.parse(req.body);
    const res = await rotateRefresh(app, refreshToken, req.headers['user-agent']);
    if (!res.ok) return reply.code(401).send({ error: `refresh_${res.reason}`, message: 'Session expired, please sign in again' });
    return res.session;
  });

  app.post('/logout', async (req, reply) => {
    const { refreshToken } = RefreshBody.parse(req.body);
    await revokeRefresh(refreshToken);
    return reply.code(204).send();
  });

  /**
   * Always the same quick 200, whether or not the address has an account, so the endpoint can't be used
   * to find out who uses Kairo: the lookup, limits and email run after the response is sent.
   */
  app.post('/password/forgot', forgotLimit, async (req) => {
    const { email } = z.object({ email: Email }).parse(req.body);
    const work = (async () => {
      const user = await db.query.users.findFirst({ where: eq(users.email, email) });
      if (!user) return;
      const code = await issueResetCode(user.id);
      if (!code) return req.log.info('password reset: limit reached, no new code sent');
      await mailer.send(email, resetCodeEmail(code, RESET.TTL_MIN));
    })().catch((err: Error) => req.log.error({ err: err.message }, 'password reset: could not issue a code'));
    // Tests read the outbox right after the call.
    if (config.NODE_ENV === 'test') await work;
    return { ok: true };
  });

  app.post('/password/reset', resetLimit, async (req, reply) => {
    const body = z.object({ email: Email, code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'), password: NewPassword }).parse(req.body);
    if (rejectWeakPassword(reply, body.password, body.email)) return reply;
    const fail = () =>
      reply.code(400).send({ error: 'invalid_code', message: 'That code is wrong or has expired. Check the newest email, or send a new code.' });
    const user = await db.query.users.findFirst({ where: eq(users.email, body.email) });
    if (!user || !(await consumeResetCode(user.id, body.code))) return fail();
    await db.update(users).set({ passwordHash: await hash(body.password), updatedAt: new Date() }).where(eq(users.id, user.id));
    await revokeAllForUser(user.id);
    await clearLoginFailures(body.email);
    notifyPasswordChange(mailer, user.email, 'reset');
    const session = await issueSession(app, user.id, req.headers['user-agent']);
    return { user: publicUser({ ...user, passwordHash: 'set' }), ...session };
  });
};
