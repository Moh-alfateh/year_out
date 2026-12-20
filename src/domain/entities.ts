import type { WeekEntry } from "./rules";

export type Role = "student" | "supervisor" | "coordinator" | "admin";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  blockedAt?: string | null;
  blockedReason?: string | null;
  mustChangePassword?: boolean;
};

export type Credentials = {
  user: User;
  passwordHash: string | null;
  mustChangePassword: boolean;
};

export type SessionRecord = {
  tokenHash: string;
  userId: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revokedAt: string | null;
};

export type Employer = {
  id: string;
  name: string;
};

export type Placement = {
  id: string;
  studentId: string;
  supervisorId: string;
  employerId: string;
  requiredHours: number;
  active: boolean;
  completedAt: string | null;
};

export type WeekLog = WeekEntry & {
  id: string;
  placementId: string;
  note: string;
  supervisorComment: string | null;
  submittedAt: string;
  decidedAt: string | null;
};

export type Actor = Pick<User, "id" | "role">;

export type SeedData = {
  users: User[];
  employers: Employer[];
  placements: Placement[];
  weeks: WeekLog[];
};

export type PlacementDetails = Placement & {
  studentName: string;
  supervisorName: string;
  employerName: string;
};

export type AuditEvent = {
  id: number;
  occurredAt: string;
  level: "info" | "warn" | "error";
  event: string;
  security: boolean;
  actorId: string | null;
  actorName: string | null;
  data: Record<string, unknown>;
};