import { asc, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { employers } from "../db/schema";
import type { EmployerRepository } from "./types";

export function createEmployerRepository(db: Db): EmployerRepository {
  return {
    async list() {
      const rows = await db.select().from(employers).orderBy(asc(employers.name));
      return rows.map((row) => ({ id: row.id, name: row.name }));
    },
    async findById(id) {
      const rows = await db.select().from(employers).where(eq(employers.id, id)).limit(1);
      return rows[0] ? { id: rows[0].id, name: rows[0].name } : null;
    },
    async getOrCreate(id, name) {
      const inserted = await db
        .insert(employers)
        .values({ id, name })
        .onConflictDoNothing({ target: employers.name })
        .returning();
      if (inserted[0]) {
        return { id: inserted[0].id, name: inserted[0].name, created: true };
      }
      const rows = await db.select().from(employers).where(eq(employers.name, name)).limit(1);
      if (!rows[0]) throw new Error("The employer could not be created.");
      return { id: rows[0].id, name: rows[0].name, created: false };
    },
  };
}