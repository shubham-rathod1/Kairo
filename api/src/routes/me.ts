import { hash, verify } from '@node-rs/argon2';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { accessOf } from '../billing/access.js';
import { db } from '../db/client.js';
import { deleteSubscriber } from '../billing/revenuecat.js';
import { aiUsage, users } from '../db/schema.js';
import { issueSession, revokeAllForUser } from '../services/auth.js';
import { publicUser } from './auth.js';

export const meRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  app.get('/me', async (req, reply) => {
    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.sub) });
    if (!user) return reply.code(401).send({ error: 'unauthorized' });
    return { user: publicUser(user), access: accessOf(user) };
  });

  /**
   * Change password: signs out every other device and returns a fresh session for this one.
   * A Google-only account has no password yet, so it sets one without currentPassword.
   */
  app.post('/me/password', async (req, reply) => {
    const body = z.object({ currentPassword: z.string().optional(), newPassword: z.string().min(8).max(128) }).parse(req.body);
    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.sub) });
    if (!user) return reply.code(401).send({ error: 'unauthorized' });
    if (user.passwordHash && !(body.currentPassword && (await verify(user.passwordHash, body.currentPassword)))) {
      return reply.code(400).send({ error: 'wrong_password', message: 'Current password is incorrect' });
    }
    await db.update(users).set({ passwordHash: await hash(body.newPassword), updatedAt: new Date() }).where(eq(users.id, user.id));
    await revokeAllForUser(user.id);
    return issueSession(app, user.id, req.headers['user-agent']);
  });

  /**
   * Permanently delete the account and everything stored for it: profile, plans, synced logs and
   * progress, journal, sessions, reset codes (FK cascade) and the AI usage rows (kept on user
   * delete elsewhere, so removed here by hand). RevenueCat's copy is removed too, best effort.
   * Confirmed with the password, or for a Google-only account by typing DELETE.
   */
  app.delete('/me', async (req, reply) => {
    const { password, confirm } = z.object({ password: z.string().optional(), confirm: z.string().optional() }).parse(req.body ?? {});
    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.sub) });
    if (!user) return reply.code(401).send({ error: 'unauthorized' });
    if (user.passwordHash) {
      if (!password || !(await verify(user.passwordHash, password))) return reply.code(400).send({ error: 'wrong_password', message: 'Password is incorrect' });
    } else if (confirm?.trim().toUpperCase() !== 'DELETE') {
      return reply.code(400).send({ error: 'confirm_delete', message: 'Type DELETE to confirm' });
    }
    await db.transaction(async (tx) => {
      await tx.delete(aiUsage).where(eq(aiUsage.userId, user.id));
      await tx.delete(users).where(eq(users.id, user.id));
    });
    await deleteSubscriber(user.id).catch((e: unknown) => req.log.warn({ err: e }, 'revenuecat delete failed'));
    return reply.code(204).send();
  });
};
