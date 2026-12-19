import { and, eq, gt, sql } from 'drizzle-orm';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { db } from '../db/client.js';
import { records } from '../db/schema.js';

/** 'baskets': user-made groups for money entries (Trip, Freelance). Older apps never send them and ignore them when pulled. */
const KINDS = ['workouts', 'meals', 'transactions', 'baskets', 'state'] as const;

/**
 * A sync whose transaction commits after another phone's pull can carry a serverSeenAt just before
 * that phone's cursor, and the phone would never see it. Pulls reach back this far; a row seen twice
 * is harmless (the app keeps the newer updatedAt).
 */
export const CURSOR_OVERLAP_MS = 30_000;

/** Rows per INSERT statement: 7 parameters a row stays far below Postgres's 65,535 limit. */
const UPSERT_CHUNK = 500;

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

type Change = z.infer<typeof SyncBody>['changes'][number];

const keyOf = (kind: string, id: string) => `${kind}\u0000${id}`;

/**
 * One INSERT can't touch the same row twice, so keep one change per row: the newest updatedAt, and on a
 * tie the first one sent (what the old row-by-row loop ended up storing).
 */
export function dedupeChanges(changes: Change[]): Change[] {
  const byKey = new Map<string, Change>();
  for (const c of changes) {
    const k = keyOf(c.kind, c.id);
    const prev = byKey.get(k);
    if (!prev || c.updatedAt > prev.updatedAt) byKey.set(k, c);
  }
  return [...byKey.values()];
}

/**
 * One round trip: push dirty rows (last-write-wins on updatedAt), pull everything
 * the server has seen since the client's cursor, return the new cursor. Editing a logged
 * workout, meal or transaction is the same row with a newer updatedAt; deleting it is a
 * tombstone (deleted: true) that other phones pull and hide.
 *
 * Rows go up in a few multi-row upserts instead of one statement per row, and the rows this
 * request itself just stored are not sent back: the phone already has them.
 */
export const syncRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', app.authenticate);

  app.post('/sync', async (req) => {
    const { since, changes } = SyncBody.parse(req.body);
    const userId = req.user.sub;
    const now = Date.now();
    const pushed = dedupeChanges(changes);

    if (pushed.length) {
      await db.transaction(async (tx) => {
        for (let i = 0; i < pushed.length; i += UPSERT_CHUNK) {
          const rows = pushed.slice(i, i + UPSERT_CHUNK).map((c) => ({
            userId,
            kind: c.kind,
            id: c.id,
            // A delete keeps only a tombstone: the amount, note and the rest are dropped from the server.
            data: c.deleted ? {} : c.data,
            updatedAt: c.updatedAt,
            deleted: c.deleted,
            serverSeenAt: now,
          }));
          await tx
            .insert(records)
            .values(rows)
            .onConflictDoUpdate({
              target: [records.userId, records.kind, records.id],
              set: {
                data: sql`excluded.data`,
                updatedAt: sql`excluded.updated_at`,
                deleted: sql`excluded.deleted`,
                serverSeenAt: sql`excluded.server_seen_at`,
              },
              setWhere: sql`${records.updatedAt} < excluded.updated_at`,
            });
        }
      });
    }

    const pulled = await db
      .select({ kind: records.kind, id: records.id, data: records.data, updatedAt: records.updatedAt, deleted: records.deleted, serverSeenAt: records.serverSeenAt })
      .from(records)
      .where(and(eq(records.userId, userId), gt(records.serverSeenAt, since > 0 ? since - CURSOR_OVERLAP_MS : 0)));

    // A row stamped `now` with the updatedAt this phone just sent is this phone's own write.
    const sent = new Map(pushed.map((c) => [keyOf(c.kind, c.id), c.updatedAt]));
    const echo = (r: (typeof pulled)[number]) => r.serverSeenAt === now && sent.get(keyOf(r.kind, r.id)) === r.updatedAt;

    return {
      cursor: now,
      changes: pulled.filter((r) => !echo(r)).map((r) => ({ kind: r.kind, id: r.id, data: r.data, updatedAt: r.updatedAt, deleted: r.deleted })),
    };
  });
};
