import { eq } from "drizzle-orm";
import type { Role, User } from "../../domain/entities";
import type { Db } from "../db/client";
import { users } from "../db/schema";
import type { UserRepository } from "./types";

function toUser(row: typeof users.$inferSelect): User {
  return { id: row.id, name: row.name, email: row.email, role: row.role as Role };
}

export function createUserRepository(db: Db): UserRepository {
  return {
    async findById(id) {
      const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return rows[0] ? toUser(rows[0]) : null;
    },
    async findByEmail(email) {
      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      return rows[0] ? toUser(rows[0]) : null;
    },
  };
}