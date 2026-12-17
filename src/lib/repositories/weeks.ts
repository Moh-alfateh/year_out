import { and, asc, eq, inArray } from "drizzle-orm";
import type { WeekLog } from "../../domain/entities";
import type { WeekStatus } from "../../domain/rules";
import type { Db } from "../db/client";
import { weekLogs } from "../db/schema";
import { isUniqueViolation } from "./pg-errors";
import type { WeekRepository } from "./types";

function toWeek(row: typeof weekLogs.$inferSelect): WeekLog {
  return {
    id: row.id,
    placementId: row.placementId,
    weekStart: row.weekStart,
    hours: Number(row.hours),
    note: row.note,
    status: row.status as WeekStatus,
    supervisorComment: row.supervisorComment,
    submittedAt: row.submittedAt.toISOString(),
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
  };
}

export function createWeekRepository(db: Db): WeekRepository {
  return {
    async findById(id) {
      const rows = await db.select().from(weekLogs).where(eq(weekLogs.id, id)).limit(1);
      return rows[0] ? toWeek(rows[0]) : null;
    },

    async listByPlacement(placementId) {
      const rows = await db
        .select()
        .from(weekLogs)
        .where(eq(weekLogs.placementId, placementId))
        .orderBy(asc(weekLogs.weekStart));
      return rows.map(toWeek);
    },

    async listByPlacements(placementIds) {
      if (placementIds.length === 0) return [];
      const rows = await db
        .select()
        .from(weekLogs)
        .where(inArray(weekLogs.placementId, placementIds))
        .orderBy(asc(weekLogs.weekStart));
      return rows.map(toWeek);
    },

    async insert(week, submittedAt) {
      try {
        const rows = await db
          .insert(weekLogs)
          .values({
            placementId: week.placementId,
            weekStart: week.weekStart,
            hours: String(week.hours),
            note: week.note,
            status: "submitted",
            submittedAt,
          })
          .returning();
        return { ok: true, week: toWeek(rows[0]) };
      } catch (error) {
        if (isUniqueViolation(error, "week_logs_one_per_week")) {
          return { ok: false, reason: "duplicate_week" };
        }
        throw error;
      }
    },

    async updateIfStatus(id, expected, changes) {
      const rows = await db
        .update(weekLogs)
        .set({
          ...(changes.hours !== undefined ? { hours: String(changes.hours) } : {}),
          ...(changes.note !== undefined ? { note: changes.note } : {}),
          ...(changes.submittedAt ? { submittedAt: changes.submittedAt } : {}),
          status: changes.status,
          supervisorComment: changes.supervisorComment,
          decidedAt: changes.decidedAt,
        })
        .where(and(eq(weekLogs.id, id), eq(weekLogs.status, expected)))
        .returning();
      return rows[0] ? toWeek(rows[0]) : null;
    },
  };
}