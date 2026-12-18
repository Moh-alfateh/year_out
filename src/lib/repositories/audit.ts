import { count, desc, eq } from "drizzle-orm";
import type { AuditEvent } from "../../domain/entities";
import type { Db } from "../db/client";
import { auditEvents, users } from "../db/schema";
import type { AuditRepository } from "./types";

export function createAuditRepository(db: Db): AuditRepository {
  return {
    async record(input) {
      await db.insert(auditEvents).values({
        occurredAt: input.occurredAt,
        level: input.level,
        event: input.event,
        security: input.security,
        actorId: input.actorId,
        data: input.data,
      });
    },

    async list(query) {
      const where = query.securityOnly ? eq(auditEvents.security, true) : undefined;

      const rows = await db
        .select({
          id: auditEvents.id,
          occurredAt: auditEvents.occurredAt,
          level: auditEvents.level,
          event: auditEvents.event,
          security: auditEvents.security,
          actorId: auditEvents.actorId,
          actorName: users.name,
          data: auditEvents.data,
        })
        .from(auditEvents)
        .leftJoin(users, eq(auditEvents.actorId, users.id))
        .where(where)
        .orderBy(desc(auditEvents.occurredAt), desc(auditEvents.id))
        .limit(query.limit)
        .offset(query.offset);

      const totals = await db.select({ value: count() }).from(auditEvents).where(where);

      const events: AuditEvent[] = rows.map((row) => ({
        id: row.id,
        occurredAt: row.occurredAt.toISOString(),
        level: row.level as AuditEvent["level"],
        event: row.event,
        security: row.security,
        actorId: row.actorId,
        actorName: row.actorName,
        data: row.data,
      }));
      return { rows: events, total: Number(totals[0]?.value ?? 0) };
    },
  };
}