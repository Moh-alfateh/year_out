import type { Placement, PlacementDetails, SeedData, WeekLog } from "../../domain/entities";
import type { InsertWeekResult, NewWeek, Repositories, WeekChanges } from "./types";
import type { WeekStatus } from "../../domain/rules";

export function createMemoryRepositories(seed: SeedData): Repositories {
  const users = structuredClone(seed.users);
  const employers = structuredClone(seed.employers);
  const placements = structuredClone(seed.placements);
  const weeks = structuredClone(seed.weeks);
  let nextWeekNumber = seed.weeks.length + 1;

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
  };
}