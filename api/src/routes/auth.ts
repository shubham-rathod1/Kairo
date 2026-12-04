import { hash, verify } from '@node-rs/argon2';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { config } from '../config.js';
import { db } from '../db/client.js';
import { passwordResets, users } from '../db/schema.js';
import { verifyGoogleIdToken } from '../lib/google.js';
import { createMailer } from '../lib/mailer.js';
import { newResetCode, safeEqualHex, sha256 } from '../lib/tokens.js';
import { issueSession, revokeAllForUser, revokeRefresh, rotateRefresh } from '../services/auth.js';

const Email = z.string().trim().toLowerCase().email('Enter a valid email');
const Password = z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password is too long');
const Credentials = z.object({ email: Email, password: Password });
const RefreshBody = z.object({ refreshToken: z.string().min(20) });

const RESET_TTL_MS = 15 * 60 * 1000;
const RESET_MAX_ATTEMPTS = 5;

/** Precomputed hash so unknown emails take as long as known ones (no account enumeration by timing). */
const DUMMY_HASH = await hash('kairo-timing-equaliser');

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

  app.post('/register', strict, async (req, reply) => {
    const body = Credentials.parse(req.body);
    const existing = await db.query.users.findFirst({ where: eq(users.email, body.email) });
    if (existing) return reply.code(409).send({ error: 'email_taken', message: 'An account with this email already exists' });
    const [user] = await db.insert(users).values({ email: body.email, passwordHash: await hash(body.password) }).returning();
    const session = await issueSession(app, user!.id, req.headers['user-agent']);
    return reply.code(201).send({ user: publicUser(user!), ...session });
  });

  app.post('/login', strict, async (req, reply) => {
    const body = z.object({ email: Email, password: z.string().min(1) }).parse(req.body);
    const user = await db.query.users.findFirst({ where: eq(users.email, body.email) });
    const ok = await verify(user?.passwordHash ?? DUMMY_HASH, body.password);
    if (user && !user.passwordHash) {
      return reply.code(401).send({ error: 'use_google', message: 'This account signs in with Google. Tap Continue with Google, or use Forgot password to set a password.' });
    }
    if (!user || !ok) return reply.code(401).send({ error: 'invalid_credentials', message: 'Email or password is incorrect' });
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

  /** Always 200 so the endpoint can't be used to discover which emails have accounts. */
  app.post('/password/forgot', strict, async (req) => {
    const { email } = z.object({ email: Email }).parse(req.body);
    const user = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (user) {
      const code = newResetCode();
      await db.update(passwordResets).set({ usedAt: new Date() }).where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt)));
      await db.insert(passwordResets).values({ userId: user.id, codeHash: sha256(`${user.id}:${code}`), expiresAt: new Date(Date.now() + RESET_TTL_MS) });
      await mailer.send(email, 'Your Kairo reset code', `Your Kairo password reset code is ${code}. It expires in 15 minutes. If you didn't ask for this, ignore this email.`);
    }
    return { ok: true };
  });

  app.post('/password/reset', strict, async (req, reply) => {
    const body = z.object({ email: Email, code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'), password: Password }).parse(req.body);
    const fail = () => reply.code(400).send({ error: 'invalid_code', message: 'That code is wrong or has expired' });
    const user = await db.query.users.findFirst({ where: eq(users.email, body.email) });
    if (!user) return fail();
    const reset = await db.query.passwordResets.findFirst({
      where: and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date())),
      orderBy: desc(passwordResets.createdAt),
    });
    if (!reset || reset.attempts >= RESET_MAX_ATTEMPTS) return fail();
    if (!safeEqualHex(reset.codeHash, sha256(`${user.id}:${body.code}`))) {
      await db.update(passwordResets).set({ attempts: reset.attempts + 1 }).where(eq(passwordResets.id, reset.id));
      return fail();
    }
    await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, reset.id));
    await db.update(users).set({ passwordHash: await hash(body.password), updatedAt: new Date() }).where(eq(users.id, user.id));
    await revokeAllForUser(user.id);
    const session = await issueSession(app, user.id, req.headers['user-agent']);
    return { user: publicUser(user), ...session };
  });
};
