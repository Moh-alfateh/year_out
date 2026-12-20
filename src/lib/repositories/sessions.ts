import { and, eq, gt, isNull, ne } from "drizzle-orm";
import type { SessionRecord } from "../../domain/entities";
import type { Db } from "../db/client";
import { sessions } from "../db/schema";
import type { SessionRepository } from "./types";

function toRecord(row: typeof sessions.$inferSelect): SessionRecord {
  return {
    tokenHash: row.id,
    userId: row.userId,
    createdAt: row.createdAt.toISOString(),
    lastSeenAt: row.lastSeenAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
  };
}

export function createSessionRepository(db: Db): SessionRepository {
  return {
    async create(session) {
      await db.insert(sessions).values({
        id: session.tokenHash,
        userId: session.userId,
        createdAt: session.createdAt,
        lastSeenAt: session.createdAt,
        expiresAt: session.expiresAt,
      });
    },

    async findActive(tokenHash, now) {
      const rows = await db
        .select()
        .from(sessions)
        .where(
          and(
            eq(sessions.id, tokenHash),
            isNull(sessions.revokedAt),
            gt(sessions.expiresAt, now)
          )
        )
        .limit(1);
      return rows[0] ? toRecord(rows[0]) : null;
    },

    async touch(tokenHash, now) {
      await db
        .update(sessions)
        .set({ lastSeenAt: now })
        .where(and(eq(sessions.id, tokenHash), isNull(sessions.revokedAt)));
    },

    async revoke(tokenHash, now) {
      await db
        .update(sessions)
        .set({ revokedAt: now })
        .where(and(eq(sessions.id, tokenHash), isNull(sessions.revokedAt)));
    },

    async revokeAllForUser(userId, now, exceptTokenHash) {
      const rows = await db
        .update(sessions)
        .set({ revokedAt: now })
        .where(
          and(
            eq(sessions.userId, userId),
            isNull(sessions.revokedAt),
            exceptTokenHash ? ne(sessions.id, exceptTokenHash) : undefined
          )
        )
        .returning({ id: sessions.id });
      return rows.length;
    },
  };
}