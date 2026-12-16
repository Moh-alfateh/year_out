import { z } from "zod";
import { confirmedHours, remainingHours } from "../domain/hours";
import type { Actor, Employer, Placement, SeedData, User, WeekLog } from "../domain/entities";
import type { ErrorCode, FieldErrors, Failure, Result } from "../domain/result";
import { weeklyLogSchema } from "../domain/schemas";
import { recentWeekStarts, weekStartOf } from "../domain/week";
import { logger } from "../lib/logger";

const returnCommentSchema = z
  .string()
  .trim()
  .min(5, "Tell the student what to fix (at least 5 characters).")
  .max(500, "Keep the comment under 500 characters.");

export type PlacementSummary = {
  placement: Placement;
  studentName: string;
  supervisorName: string;
  employerName: string;
  weeks: WeekLog[];
  confirmed: number;
  remaining: number;
};

export type Decision = { action: "confirm" } | { action: "return"; comment: string };

function failure(code: ErrorCode, message: string, fieldErrors?: FieldErrors): Failure {
  return fieldErrors
    ? { ok: false, code, message, fieldErrors }
    : { ok: false, code, message };
}

function success<T>(value: T): Result<T> {
  return { ok: true, value };
}

export class MemoryStore {
  private users: User[];
  private employers: Employer[];
  private placements: Placement[];
  private weeks: WeekLog[];
  private nextWeekNumber: number;
  private clock: () => Date;

  constructor(seed: SeedData, clock: () => Date = () => new Date()) {
    this.users = structuredClone(seed.users);
    this.employers = structuredClone(seed.employers);
    this.placements = structuredClone(seed.placements);
    this.weeks = structuredClone(seed.weeks);
    this.nextWeekNumber = seed.weeks.length + 1;
    this.clock = clock;
  }

  findUserByEmail(email: string): User | undefined {
    const normalized = email.trim().toLowerCase();
    const user = this.users.find((candidate) => candidate.email === normalized);
    return user ? { ...user } : undefined;
  }

  findUserById(id: string): User | undefined {
    const user = this.users.find((candidate) => candidate.id === id);
    return user ? { ...user } : undefined;
  }

  private deny(actor: Actor, action: string): Failure {
    logger.warn("access.denied", { actorId: actor.id, role: actor.role, action });
    return failure("forbidden", "You are not allowed to do this.");
  }

  private nameOf(userId: string): string {
    return this.users.find((user) => user.id === userId)?.name ?? "Unknown";
  }

  private employerNameOf(employerId: string): string {
    return this.employers.find((employer) => employer.id === employerId)?.name ?? "Unknown";
  }

  private activePlacementOf(studentId: string): Placement | undefined {
    return this.placements.find((p) => p.studentId === studentId && p.active);
  }

  private summarize(placement: Placement): PlacementSummary {
    const weeks = this.weeks
      .filter((week) => week.placementId === placement.id)
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
    return {
      placement: { ...placement },
      studentName: this.nameOf(placement.studentId),
      supervisorName: this.nameOf(placement.supervisorId),
      employerName: this.employerNameOf(placement.employerId),
      weeks: weeks.map((week) => ({ ...week })),
      confirmed: confirmedHours(weeks),
      remaining: remainingHours(placement.requiredHours, weeks),
    };
  }

  summaryForStudent(actor: Actor): Result<PlacementSummary> {
    if (actor.role !== "student") return this.deny(actor, "summary.student");
    const placement =
      this.activePlacementOf(actor.id) ??
      this.placements.filter((p) => p.studentId === actor.id).at(-1);
    if (!placement) {
      return failure("no_active_placement", "You do not have a placement yet.");
    }
    return success(this.summarize(placement));
  }

  availableWeekStarts(actor: Actor, count: number = 16): Result<string[]> {
    if (actor.role !== "student") return this.deny(actor, "weeks.available");
    const placement = this.activePlacementOf(actor.id);
    if (!placement) return success([]);
    const logged = new Set(
      this.weeks
        .filter((week) => week.placementId === placement.id)
        .map((week) => week.weekStart)
    );
    return success(recentWeekStarts(this.clock(), count).filter((start) => !logged.has(start)));
  }

  submitWeek(actor: Actor, input: unknown): Result<WeekLog> {
    if (actor.role !== "student") return this.deny(actor, "week.submit");

    const placement = this.activePlacementOf(actor.id);
    if (!placement) {
      logger.warn("week.refused", { studentId: actor.id, reason: "no_active_placement" });
      return failure("no_active_placement", "You do not have an active placement.");
    }

    const parsed = weeklyLogSchema.safeParse(input);
    if (!parsed.success) {
      logger.warn("week.refused", { studentId: actor.id, reason: "invalid_input" });
      return failure(
        "invalid_input",
        "Please fix the marked fields.",
        z.flattenError(parsed.error).fieldErrors
      );
    }

    if (parsed.data.weekStart > weekStartOf(this.clock())) {
      logger.warn("week.refused", {
        studentId: actor.id,
        reason: "future_week",
        weekStart: parsed.data.weekStart,
      });
      return failure(
        "invalid_input",
        "You cannot log a week that has not started yet.",
        { weekStart: ["You cannot log a week that has not started yet."] }
      );
    }

    const duplicate = this.weeks.some(
      (week) => week.placementId === placement.id && week.weekStart === parsed.data.weekStart
    );
    if (duplicate) {
      logger.warn("week.refused", {
        studentId: actor.id,
        reason: "duplicate_week",
        weekStart: parsed.data.weekStart,
      });
      return failure("duplicate_week", "This week is already logged.", {
        weekStart: ["This week is already logged."],
      });
    }

    const log: WeekLog = {
      id: `wk-${this.nextWeekNumber}`,
      placementId: placement.id,
      weekStart: parsed.data.weekStart,
      hours: parsed.data.hours,
      note: parsed.data.note,
      status: "submitted",
      supervisorComment: null,
      submittedAt: new Date().toISOString(),
      decidedAt: null,
    };
    this.nextWeekNumber += 1;
    this.weeks.push(log);
    logger.info("week.submitted", {
      placementId: placement.id,
      weekStart: log.weekStart,
      hours: log.hours,
    });
    return success({ ...log });
  }

  resubmitWeek(actor: Actor, logId: string, input: unknown): Result<WeekLog> {
    if (actor.role !== "student") return this.deny(actor, "week.resubmit");

    const log = this.weeks.find((week) => week.id === logId);
    if (!log) return this.deny(actor, "week.resubmit");
    const placement = this.placements.find((p) => p.id === log.placementId);
    if (!placement || placement.studentId !== actor.id) {
      return this.deny(actor, "week.resubmit");
    }
    if (!placement.active) {
      return failure("no_active_placement", "This placement is closed.");
    }
    if (log.status !== "returned") {
      return failure("invalid_state", "Only a returned week can be sent again.");
    }

    const raw =
      typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
    const parsed = weeklyLogSchema.safeParse({ ...raw, weekStart: log.weekStart });
    if (!parsed.success) {
      logger.warn("week.refused", { studentId: actor.id, reason: "invalid_input" });
      return failure(
        "invalid_input",
        "Please fix the marked fields.",
        z.flattenError(parsed.error).fieldErrors
      );
    }

    log.hours = parsed.data.hours;
    log.note = parsed.data.note;
    log.status = "submitted";
    log.supervisorComment = null;
    log.submittedAt = new Date().toISOString();
    log.decidedAt = null;
    logger.info("week.submitted", {
      placementId: placement.id,
      weekStart: log.weekStart,
      hours: log.hours,
      resubmitted: true,
    });
    return success({ ...log });
  }

  decideWeek(actor: Actor, logId: string, decision: Decision): Result<WeekLog> {
    if (actor.role !== "supervisor") return this.deny(actor, "week.decide");

    const log = this.weeks.find((week) => week.id === logId);
    if (!log) return this.deny(actor, "week.decide");
    const placement = this.placements.find((p) => p.id === log.placementId);
    if (!placement || placement.supervisorId !== actor.id) {
      return this.deny(actor, "week.decide");
    }
    if (log.status !== "submitted") {
      return failure(
        "invalid_state",
        "Only a week that is waiting for review can be confirmed or returned."
      );
    }

    if (decision.action === "return") {
      const comment = returnCommentSchema.safeParse(decision.comment);
      if (!comment.success) {
        return failure("invalid_input", "Please write a comment for the student.", {
          comment: comment.error.issues.map((issue: { message: string }) => issue.message),
        });
      }
      log.status = "returned";
      log.supervisorComment = comment.data;
      log.decidedAt = new Date().toISOString();
      logger.info("week.returned", {
        placementId: placement.id,
        weekStart: log.weekStart,
        supervisorId: actor.id,
      });
      return success({ ...log });
    }

    log.status = "confirmed";
    log.decidedAt = new Date().toISOString();
    logger.info("week.confirmed", {
      placementId: placement.id,
      weekStart: log.weekStart,
      hours: log.hours,
      supervisorId: actor.id,
    });
    return success({ ...log });
  }

  listForSupervisor(actor: Actor): Result<PlacementSummary[]> {
    if (actor.role !== "supervisor") return this.deny(actor, "list.supervisor");
    return success(
      this.placements
        .filter((p) => p.supervisorId === actor.id)
        .map((p) => this.summarize(p))
    );
  }

  listBelowRequired(actor: Actor): Result<PlacementSummary[]> {
    if (actor.role !== "coordinator") return this.deny(actor, "list.coordinator");
    return success(
      this.placements
        .filter((p) => p.active)
        .map((p) => this.summarize(p))
        .filter((summary) => summary.confirmed < summary.placement.requiredHours)
    );
  }

  listReadyToComplete(actor: Actor): Result<PlacementSummary[]> {
    if (actor.role !== "coordinator") return this.deny(actor, "list.ready");
    return success(
      this.placements
        .filter((p) => p.active)
        .map((p) => this.summarize(p))
        .filter((summary) => summary.confirmed >= summary.placement.requiredHours)
    );
  }

  listCompleted(actor: Actor): Result<PlacementSummary[]> {
    if (actor.role !== "coordinator") return this.deny(actor, "list.completed");
    return success(
      this.placements.filter((p) => !p.active).map((p) => this.summarize(p))
    );
  }

  completePlacement(actor: Actor, placementId: string): Result<Placement> {
    if (actor.role !== "coordinator") return this.deny(actor, "placement.complete");

    const placement = this.placements.find((p) => p.id === placementId);
    if (!placement) return this.deny(actor, "placement.complete");
    if (!placement.active) {
      return failure("invalid_state", "This placement is already closed.");
    }

    const summary = this.summarize(placement);
    if (summary.confirmed < placement.requiredHours) {
      return failure(
        "hours_not_met",
        `Confirmed hours are ${summary.confirmed} of ${placement.requiredHours}. The placement cannot be completed yet.`
      );
    }

    placement.active = false;
    placement.completedAt = new Date().toISOString();
    logger.info("placement.completed", {
      placementId: placement.id,
      confirmedHours: summary.confirmed,
      coordinatorId: actor.id,
    });
    return success({ ...placement });
  }
}