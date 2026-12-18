import { and, asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { PlacementDetails } from "../../domain/entities";
import type { Db } from "../db/client";
import { employers, placements, users } from "../db/schema";
import { isCheckViolation, isUniqueViolation } from "./pg-errors";
import type { PlacementRepository } from "./types";

const students = alias(users, "students");
const supervisors = alias(users, "supervisors");

type Row = {
  id: string;
  studentId: string;
  supervisorId: string;
  employerId: string;
  requiredHours: string;
  active: boolean;
  completedAt: Date | null;
  studentName: string;
  supervisorName: string;
  employerName: string;
};

function toDetails(row: Row): PlacementDetails {
  return {
    id: row.id,
    studentId: row.studentId,
    supervisorId: row.supervisorId,
    employerId: row.employerId,
    requiredHours: Number(row.requiredHours),
    active: row.active,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    studentName: row.studentName,
    supervisorName: row.supervisorName,
    employerName: row.employerName,
  };
}

function baseSelect(db: Db) {
  return db
    .select({
      id: placements.id,
      studentId: placements.studentId,
      supervisorId: placements.supervisorId,
      employerId: placements.employerId,
      requiredHours: placements.requiredHours,
      active: placements.active,
      completedAt: placements.completedAt,
      studentName: students.name,
      supervisorName: supervisors.name,
      employerName: employers.name,
    })
    .from(placements)
    .innerJoin(students, eq(placements.studentId, students.id))
    .innerJoin(supervisors, eq(placements.supervisorId, supervisors.id))
    .innerJoin(employers, eq(placements.employerId, employers.id));
}

export function createPlacementRepository(db: Db): PlacementRepository {
  async function findById(id: string) {
    const rows = await baseSelect(db).where(eq(placements.id, id)).limit(1);
    return rows[0] ? toDetails(rows[0]) : null;
  }

  return {
    findById,
    async findActiveByStudent(studentId) {
      const rows = await baseSelect(db)
        .where(and(eq(placements.studentId, studentId), eq(placements.active, true)))
        .limit(1);
      return rows[0] ? toDetails(rows[0]) : null;
    },
    async findLatestByStudent(studentId) {
      const rows = await baseSelect(db)
        .where(eq(placements.studentId, studentId))
        .orderBy(desc(placements.completedAt))
        .limit(1);
      return rows[0] ? toDetails(rows[0]) : null;
    },
    async listBySupervisor(supervisorId) {
      const rows = await baseSelect(db)
        .where(eq(placements.supervisorId, supervisorId))
        .orderBy(asc(students.name));
      return rows.map(toDetails);
    },
    async listByActive(active) {
      const rows = await baseSelect(db)
        .where(eq(placements.active, active))
        .orderBy(asc(students.name));
      return rows.map(toDetails);
    },
    async create(input) {
      try {
        await db.insert(placements).values({
          id: input.id,
          studentId: input.studentId,
          supervisorId: input.supervisorId,
          employerId: input.employerId,
          requiredHours: String(input.requiredHours),
        });
      } catch (error) {
        if (isUniqueViolation(error, "placements_one_active_per_student")) {
          return { ok: false, reason: "student_has_active_placement" };
        }
        if (isCheckViolation(error, "placements_student_is_not_supervisor")) {
          return { ok: false, reason: "same_person" };
        }
        throw error;
      }
      const created = await findById(input.id);
      if (!created) throw new Error("The placement was not found after it was created.");
      return { ok: true, placement: created };
    },
    async markCompleted(id, completedAt) {
      const rows = await db
        .update(placements)
        .set({ active: false, completedAt })
        .where(and(eq(placements.id, id), eq(placements.active, true)))
        .returning({ id: placements.id });
      return rows.length > 0;
    },
  };
}