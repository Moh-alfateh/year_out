import { asc, eq } from "drizzle-orm";
import type { Role, User } from "../../domain/entities";
import type { Db } from "../db/client";
import { users } from "../db/schema";
import { isUniqueViolation } from "./pg-errors";
import type { UserRepository } from "./types";

function toUser(row: typeof users.$inferSelect): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role as Role,
    blockedAt: row.blockedAt ? row.blockedAt.toISOString() : null,
    blockedReason: row.blockedReason,
  };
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
    async listAll() {
      const rows = await db.select().from(users).orderBy(asc(users.role), asc(users.name));
      return rows.map(toUser);
    },
    async create(user) {
      try {
        const rows = await db
          .insert(users)
          .values({ id: user.id, name: user.name, email: user.email, role: user.role })
          .returning();
        return { ok: true, user: toUser(rows[0]) };
      } catch (error) {
        if (isUniqueViolation(error, "users_email_key")) {
          return { ok: false, reason: "email_taken" };
        }
        throw error;
      }
    },
    async setBlocked(id, blockedAt, reason) {
      const rows = await db
        .update(users)
        .set({ blockedAt, blockedReason: reason })
        .where(eq(users.id, id))
        .returning({ id: users.id });
      return rows.length > 0;
    },
  };
}