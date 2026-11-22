import { hash, verify } from '@node-rs/argon2';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { db } from '../db/client.js';
import { users } from '../db/schema.js';

const Credentials = z.object({ email: z.string().email().toLowerCase(), password: z.string().min(8) });

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post('/register', async (req, reply) => {
    const body = Credentials.parse(req.body);
    const existing = await db.query.users.findFirst({ where: eq(users.email, body.email) });
    if (existing) return reply.code(409).send({ error: 'email_taken' });
    const [user] = await db
      .insert(users)
      .values({ email: body.email, passwordHash: await hash(body.password) })
      .returning({ id: users.id });
    return { token: app.jwt.sign({ sub: user!.id }) };
  });

  app.post('/login', async (req, reply) => {
    const body = Credentials.parse(req.body);
    const user = await db.query.users.findFirst({ where: eq(users.email, body.email) });
    if (!user || !(await verify(user.passwordHash, body.password))) {
      return reply.code(401).send({ error: 'invalid_credentials' });
    }
    return { token: app.jwt.sign({ sub: user.id }) };
  });
};
