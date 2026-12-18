import type {
  AuditEvent,
  Placement,
  PlacementDetails,
  SeedData,
  User,
  WeekLog,
} from "../../domain/entities";
import type { WeekStatus } from "../../domain/rules";
import type { InsertWeekResult, NewWeek, Repositories, WeekChanges } from "./types";

export function createMemoryRepositories(seed: SeedData): Repositories {
  const users = structuredClone(seed.users);
  const employers = structuredClone(seed.employers);
  const placements = structuredClone(seed.placements);
  const weeks = structuredClone(seed.weeks);
  const events: AuditEvent[] = [];
  let nextWeekNumber = seed.weeks.length + 1;
  let nextEventId = 1;

  const nameOf = (id: string) => users.find((user) => user.id === id)?.name ?? "Unknown";
  const employerNameOf = (id: string) =>
    employers.find((employer) => employer.id === id)?.name ?? "Unknown";

  const details = (placement: Placement): PlacementDetails => ({
    ...placement,
    studentName: nameOf(placement.studentId),
    supervisorName: nameOf(placement.supervisorId),
    employerName: employerNameOf(placement.employerId),
  });

  const byName = (a: PlacementDetails, b: PlacementDetails) =>
    a.studentName.localeCompare(b.studentName);
  const byWeek = (a: WeekLog, b: WeekLog) => a.weekStart.localeCompare(b.weekStart);

  return {
    users: {
      async findById(id) {
        const user = users.find((candidate) => candidate.id === id);
        return user ? { ...user } : null;
      },
      async findByEmail(email) {
        const user = users.find((candidate) => candidate.email === email);
        return user ? { ...user } : null;
      },
      async listAll() {
        return users
          .map((user) => ({ ...user }))
          .sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
      },
      async create(input) {
        if (users.some((candidate) => candidate.email === input.email)) {
          return { ok: false, reason: "email_taken" };
        }
        const created: User = {
          id: input.id,
          name: input.name,
          email: input.email,
          role: input.role,
          blockedAt: null,
          blockedReason: null,
        };
        users.push(created);
        return { ok: true, user: { ...created } };
      },
      async setBlocked(id, blockedAt, reason) {
        const user = users.find((candidate) => candidate.id === id);
        if (!user) return false;
        user.blockedAt = blockedAt ? blockedAt.toISOString() : null;
        user.blockedReason = reason;
        return true;
      },
    },

    employers: {
      async list() {
        return employers
          .map((employer) => ({ ...employer }))
          .sort((a, b) => a.name.localeCompare(b.name));
      },
      async findById(id) {
        const employer = employers.find((candidate) => candidate.id === id);
        return employer ? { ...employer } : null;
      },
      async getOrCreate(id, name) {
        const existing = employers.find((candidate) => candidate.name === name);
        if (existing) return { ...existing, created: false };
        const created = { id, name };
        employers.push(created);
        return { ...created, created: true };
      },
    },

    placements: {
      async findById(id) {
        const placement = placements.find((candidate) => candidate.id === id);
        return placement ? details(placement) : null;
      },
      async findActiveByStudent(studentId) {
        const placement = placements.find((p) => p.studentId === studentId && p.active);
        return placement ? details(placement) : null;
      },
      async findLatestByStudent(studentId) {
        const own = placements.filter((p) => p.studentId === studentId);
        const active = own.find((p) => p.active);
        const latest =
          active ??
          [...own].sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))[0];
        return latest ? details(latest) : null;
      },
      async listBySupervisor(supervisorId) {
        return placements
          .filter((p) => p.supervisorId === supervisorId)
          .map(details)
          .sort(byName);
      },
      async listByActive(active) {
        return placements
          .filter((p) => p.active === active)
          .map(details)
          .sort(byName);
      },
      async create(input) {
        if (input.studentId === input.supervisorId) {
          return { ok: false, reason: "same_person" };
        }
        if (placements.some((p) => p.studentId === input.studentId && p.active)) {
          return { ok: false, reason: "student_has_active_placement" };
        }
        const created: Placement = {
          id: input.id,
          studentId: input.studentId,
          supervisorId: input.supervisorId,
          employerId: input.employerId,
          requiredHours: input.requiredHours,
          active: true,
          completedAt: null,
        };
        placements.push(created);
        return { ok: true, placement: details(created) };
      },
      async markCompleted(id, completedAt) {
        const placement = placements.find((p) => p.id === id && p.active);
        if (!placement) return false;
        placement.active = false;
        placement.completedAt = completedAt.toISOString();
        return true;
      },
    },

    weeks: {
      async findById(id) {
        const week = weeks.find((candidate) => candidate.id === id);
        return week ? { ...week } : null;
      },
      async listByPlacement(placementId) {
        return weeks
          .filter((week) => week.placementId === placementId)
          .map((week) => ({ ...week }))
          .sort(byWeek);
      },
      async listByPlacements(placementIds) {
        return weeks
          .filter((week) => placementIds.includes(week.placementId))
          .map((week) => ({ ...week }))
          .sort(byWeek);
      },
      async insert(week: NewWeek, submittedAt: Date): Promise<InsertWeekResult> {
        const duplicate = weeks.some(
          (existing) =>
            existing.placementId === week.placementId && existing.weekStart === week.weekStart
        );
        if (duplicate) return { ok: false, reason: "duplicate_week" };

        const created: WeekLog = {
          id: `wk-${nextWeekNumber}`,
          placementId: week.placementId,
          weekStart: week.weekStart,
          hours: week.hours,
          note: week.note,
          status: "submitted",
          supervisorComment: null,
          submittedAt: submittedAt.toISOString(),
          decidedAt: null,
        };
        nextWeekNumber += 1;
        weeks.push(created);
        return { ok: true, week: { ...created } };
      },
      async updateIfStatus(id: string, expected: WeekStatus, changes: WeekChanges) {
        const week = weeks.find((candidate) => candidate.id === id);
        if (!week || week.status !== expected) return null;
        if (changes.hours !== undefined) week.hours = changes.hours;
        if (changes.note !== undefined) week.note = changes.note;
        if (changes.submittedAt) week.submittedAt = changes.submittedAt.toISOString();
        week.status = changes.status;
        week.supervisorComment = changes.supervisorComment;
        week.decidedAt = changes.decidedAt ? changes.decidedAt.toISOString() : null;
        return { ...week };
      },
    },

    audit: {
      async record(input) {
        const actor = input.actorId
          ? users.find((candidate) => candidate.id === input.actorId)
          : undefined;
        events.push({
          id: nextEventId,
          occurredAt: input.occurredAt.toISOString(),
          level: input.level,
          event: input.event,
          security: input.security,
          actorId: input.actorId,
          actorName: actor ? actor.name : null,
          data: structuredClone(input.data),
        });
        nextEventId += 1;
      },
      async list(query) {
        const filtered = events
          .filter((event) => !query.securityOnly || event.security)
          .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.id - a.id);
        return {
          rows: filtered
            .slice(query.offset, query.offset + query.limit)
            .map((event) => ({ ...event })),
          total: filtered.length,
        };
      },
    },
  };
}