import type {
  AuditEvent,
  Employer,
  PlacementDetails,
  Role,
  User,
  WeekLog,
} from "../../domain/entities";
import type { WeekStatus } from "../../domain/rules";

export type NewWeek = {
  placementId: string;
  weekStart: string;
  hours: number;
  note: string;
};

export type InsertWeekResult =
  | { ok: true; week: WeekLog }
  | { ok: false; reason: "duplicate_week" };

export type WeekChanges = {
  hours?: number;
  note?: string;
  status: WeekStatus;
  supervisorComment: string | null;
  submittedAt?: Date;
  decidedAt: Date | null;
};

export type AuditInput = {
  occurredAt: Date;
  level: "info" | "warn" | "error";
  event: string;
  security: boolean;
  actorId: string | null;
  data: Record<string, unknown>;
};

export type AuditQuery = {
  securityOnly: boolean;
  limit: number;
  offset: number;
};

export type AuditPage = {
  rows: AuditEvent[];
  total: number;
};

export type NewUser = { id: string; name: string; email: string; role: Role };

export type CreateUserResult =
  | { ok: true; user: User }
  | { ok: false; reason: "email_taken" };

export type NewPlacement = {
  id: string;
  studentId: string;
  supervisorId: string;
  employerId: string;
  requiredHours: number;
};

export type CreatePlacementResult =
  | { ok: true; placement: PlacementDetails }
  | { ok: false; reason: "student_has_active_placement" | "same_person" };

export type EmployerResult = Employer & { created: boolean };

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  listAll(): Promise<User[]>;
  create(user: NewUser): Promise<CreateUserResult>;
  setBlocked(id: string, blockedAt: Date | null, reason: string | null): Promise<boolean>;
}

export interface EmployerRepository {
  list(): Promise<Employer[]>;
  findById(id: string): Promise<Employer | null>;
  getOrCreate(id: string, name: string): Promise<EmployerResult>;
}

export interface PlacementRepository {
  findById(id: string): Promise<PlacementDetails | null>;
  findActiveByStudent(studentId: string): Promise<PlacementDetails | null>;
  findLatestByStudent(studentId: string): Promise<PlacementDetails | null>;
  listBySupervisor(supervisorId: string): Promise<PlacementDetails[]>;
  listByActive(active: boolean): Promise<PlacementDetails[]>;
  create(placement: NewPlacement): Promise<CreatePlacementResult>;
  markCompleted(id: string, completedAt: Date): Promise<boolean>;
}

export interface WeekRepository {
  findById(id: string): Promise<WeekLog | null>;
  listByPlacement(placementId: string): Promise<WeekLog[]>;
  listByPlacements(placementIds: string[]): Promise<WeekLog[]>;
  insert(week: NewWeek, submittedAt: Date): Promise<InsertWeekResult>;
  updateIfStatus(
    id: string,
    expected: WeekStatus,
    changes: WeekChanges
  ): Promise<WeekLog | null>;
}

export interface AuditRepository {
  record(input: AuditInput): Promise<void>;
  list(query: AuditQuery): Promise<AuditPage>;
}

export type Repositories = {
  users: UserRepository;
  employers: EmployerRepository;
  placements: PlacementRepository;
  weeks: WeekRepository;
  audit: AuditRepository;
};