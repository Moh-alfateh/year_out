import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  role: text("role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  blockedAt: timestamp("blocked_at", { withTimezone: true }),
  blockedReason: text("blocked_reason"),
  passwordHash: text("password_hash"),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  passwordChangedAt: timestamp("password_changed_at", { withTimezone: true }),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const employers = pgTable("employers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
});

export const placements = pgTable("placements", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => users.id),
  supervisorId: text("supervisor_id")
    .notNull()
    .references(() => users.id),
  employerId: text("employer_id")
    .notNull()
    .references(() => employers.id),
  requiredHours: numeric("required_hours", { precision: 6, scale: 1 }).notNull(),
  active: boolean("active").notNull().default(true),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const weekLogs = pgTable("week_logs", {
  id: text("id")
    .primaryKey()
    .default(sql`gen_random_uuid()::text`),
  placementId: text("placement_id")
    .notNull()
    .references(() => placements.id),
  weekStart: date("week_start").notNull(),
  hours: numeric("hours", { precision: 4, scale: 1 }).notNull(),
  note: text("note").notNull(),
  status: text("status").notNull().default("submitted"),
  supervisorComment: text("supervisor_comment"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});

export const auditEvents = pgTable("audit_events", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  level: text("level").notNull(),
  event: text("event").notNull(),
  security: boolean("security").notNull().default(false),
  actorId: text("actor_id").references(() => users.id),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
});