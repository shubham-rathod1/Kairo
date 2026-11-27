import { randomUUID } from 'node:crypto';

import { and, eq, gt, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';

import { config } from '../config.js';
import { db } from '../db/client.js';
import { refreshTokens } from '../db/schema.js';
import { newOpaqueToken, sha256 } from '../lib/tokens.js';

export type Session = { accessToken: string; refreshToken: string; expiresIn: number };

const DAY = 24 * 60 * 60 * 1000;

function ttlSeconds(ttl: string): number {
  const m = /^(\d+)([smhd])$/.exec(ttl);
  if (!m) return 900;
  return Number(m[1]) * { s: 1, m: 60, h: 3600, d: 86400 }[m[2] as 's' | 'm' | 'h' | 'd'];
}

/** Issue an access JWT plus a new refresh token (optionally continuing a rotation family). */
export async function issueSession(app: FastifyInstance, userId: string, userAgent?: string, family: string = randomUUID()): Promise<Session> {
  const refreshToken = newOpaqueToken();
  await db.insert(refreshTokens).values({
    userId,
    tokenHash: sha256(refreshToken),
    family,
    userAgent: userAgent?.slice(0, 200),
    expiresAt: new Date(Date.now() + config.REFRESH_TOKEN_DAYS * DAY),
  });
  const accessToken = app.jwt.sign({ sub: userId }, { expiresIn: config.ACCESS_TOKEN_TTL });
  return { accessToken, refreshToken, expiresIn: ttlSeconds(config.ACCESS_TOKEN_TTL) };
}

export type RotateResult = { ok: true; session: Session } | { ok: false; reason: 'invalid' | 'reused' | 'expired' };

/**
 * Rotate a refresh token. Presenting an already-revoked token means it leaked,
 * so the whole family (every device session descended from that login) is revoked.
 */
export async function rotateRefresh(app: FastifyInstance, token: string, userAgent?: string): Promise<RotateResult> {
  const row = await db.query.refreshTokens.findFirst({ where: eq(refreshTokens.tokenHash, sha256(token)) });
  if (!row) return { ok: false, reason: 'invalid' };
  if (row.revokedAt) {
    await db.update(refreshTokens).set({ revokedAt: new Date() }).where(and(eq(refreshTokens.family, row.family), isNull(refreshTokens.revokedAt)));
    return { ok: false, reason: 'reused' };
  }
  if (row.expiresAt.getTime() < Date.now()) return { ok: false, reason: 'expired' };

  // Only one concurrent rotation wins.
  const revoked = await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.id, row.id), isNull(refreshTokens.revokedAt)))
    .returning({ id: refreshTokens.id });
  if (!revoked.length) return { ok: false, reason: 'reused' };

  return { ok: true, session: await issueSession(app, row.userId, userAgent, row.family) };
}

export async function revokeRefresh(token: string) {
  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(and(eq(refreshTokens.tokenHash, sha256(token)), isNull(refreshTokens.revokedAt)));
}

export async function revokeAllForUser(userId: string) {
  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
}

export async function activeSessionCount(userId: string) {
  const rows = await db
    .select({ id: refreshTokens.id })
    .from(refreshTokens)
    .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt), gt(refreshTokens.expiresAt, new Date())));
  return rows.length;
}
