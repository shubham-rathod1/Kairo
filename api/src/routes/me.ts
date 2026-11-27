import { hash, verify } from '@node-rs/argon2';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { accessOf } from '../billing/access.js';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { issueSession, revokeAllForUser } from '../services/auth.js';

export const meRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  app.get('/me', async (req, reply) => {
    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.sub) });
    if (!user) return reply.code(401).send({ error: 'unauthorized' });
    return { user: { id: user.id, email: user.email, plan: user.plan, createdAt: user.createdAt }, access: accessOf(user) };
  });

  /** Change password: signs out every other device and returns a fresh session for this one. */
  app.post('/me/password', async (req, reply) => {
    const body = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(128) }).parse(req.body);
    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.sub) });
    if (!user || !(await verify(user.passwordHash, body.currentPassword))) {
      return reply.code(400).send({ error: 'wrong_password', message: 'Current password is incorrect' });
    }
    await db.update(users).set({ passwordHash: await hash(body.newPassword), updatedAt: new Date() }).where(eq(users.id, user.id));
    await revokeAllForUser(user.id);
    return issueSession(app, user.id, req.headers['user-agent']);
  });

  /** Permanently delete the account and every row that belongs to it (FK cascade). */
  app.delete('/me', async (req, reply) => {
    const { password } = z.object({ password: z.string().min(1) }).parse(req.body);
    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.sub) });
    if (!user || !(await verify(user.passwordHash, password))) {
      return reply.code(400).send({ error: 'wrong_password', message: 'Password is incorrect' });
    }
    await db.delete(users).where(eq(users.id, user.id));
    return reply.code(204).send();
  });
};
