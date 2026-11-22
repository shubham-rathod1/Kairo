import { and, eq, gt, sql } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { db } from '../db/client.js';
import { records } from '../db/schema.js';

const KINDS = ['workouts', 'meals', 'transactions', 'state'] as const;

const SyncBody = z.object({
  /** Server cursor from the previous sync (0 on first sync). */
  since: z.number().int().nonnegative(),
  changes: z
    .array(
      z.object({
        kind: z.enum(KINDS),
        id: z.string().min(1),
        data: z.record(z.string(), z.unknown()),
        updatedAt: z.number().int(),
        deleted: z.boolean().default(false),
      }),
    )
    .max(1000),
});

/**
 * One round trip: push dirty rows (last-write-wins on updatedAt), pull everything
 * the server has seen since the client's cursor, return the new cursor.
 */
export const syncRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  app.post('/sync', async (req) => {
    const { since, changes } = SyncBody.parse(req.body);
    const userId = req.user.sub;
    const now = Date.now();

    await db.transaction(async (tx) => {
      for (const c of changes) {
        await tx
        .insert(records)
        .values({ userId, kind: c.kind, id: c.id, data: c.data, updatedAt: c.updatedAt, deleted: c.deleted, serverSeenAt: now })
        .onConflictDoUpdate({
          target: [records.userId, records.kind, records.id],
          set: { data: c.data, updatedAt: c.updatedAt, deleted: c.deleted, serverSeenAt: now },
          setWhere: sql`${records.updatedAt} < ${c.updatedAt}`,
        });
      }
    });

    const pulled = await db
      .select()
      .from(records)
      .where(and(eq(records.userId, userId), gt(records.serverSeenAt, since)));

    return {
      cursor: now,
      changes: pulled.map((r) => ({ kind: r.kind, id: r.id, data: r.data, updatedAt: r.updatedAt, deleted: r.deleted })),
    };
  });
};
