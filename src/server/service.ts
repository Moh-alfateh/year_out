import { z } from "zod";
import { confirmedHours, remainingHours } from "../domain/hours";
import type { Actor, Placement, PlacementDetails, User, WeekLog } from "../domain/entities";
import type { ErrorCode, FieldErrors, Failure, Result } from "../domain/result";
import { weeklyLogSchema } from "../domain/schemas";
import { recentWeekStarts, weekStartOf } from "../domain/week";
import { logger } from "../lib/logger";
import { timed } from "./timing";
import type { Repositories } from "../lib/repositories/types";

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

function summarize(details: PlacementDetails, weeks: WeekLog[]): PlacementSummary {
  const { studentName, supervisorName, employerName, ...placement } = details;
  const ordered = [...weeks].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  return {
    placement,
    studentName,
    supervisorName,
    employerName,
    weeks: ordered,
    confirmed: confirmedHours(ordered),
    remaining: remainingHours(placement.requiredHours, ordered),
  };
}

function canCoordinate(actor: Actor): boolean {
  return actor.role === "coordinator" || actor.role === "admin";
}

export class PlacementService {
  private repos: Repositories;
  private clock: () => Date;

  constructor(repos: Repositories, clock: () => Date = () => new Date()) {
    this.repos = repos;
    this.clock = clock;
  }

  private deny(actor: Actor, action: string): Failure {
    logger.warn("access.denied", { actorId: actor.id, role: actor.role, action });
    return failure("forbidden", "You are not allowed to do this.");
  }

  private changedMeanwhile(): Failure {
    return failure(
      "invalid_state",
      "This week was changed by someone else. Please reload the page."
    );
  }

  private async safe<T>(action: string, run: () => Promise<Result<T>>): Promise<Result<T>> {
    try {
      return await timed(action, run);
    } catch (error) {
      logger.error("app.error", { action, error });
      return failure(
        "unavailable",
        "Something went wrong on our side. Please try again in a moment."
      );
    }
  }

  private async summaries(placements: PlacementDetails[]): Promise<PlacementSummary[]> {
    const weeks = await this.repos.weeks.listByPlacements(placements.map((p) => p.id));
    return placements.map((placement) =>
      summarize(
        placement,
        weeks.filter((week) => week.placementId === placement.id)
      )
    );
  }

    async health(): Promise<boolean> {
    try {
      await this.repos.users.findById("health-check");
      return true;
    } catch {
      return false;
    }
  }

  async findUserByEmail(email: string): Promise<User | null> {
    return this.repos.users.findByEmail(email.trim().toLowerCase());
  }

  async findUserById(id: string): Promise<User | null> {
    return this.repos.users.findById(id);
  }

  summaryForStudent(actor: Actor): Promise<Result<PlacementSummary>> {
    return this.safe("summary.student", async () => {
      if (actor.role !== "student") return this.deny(actor, "summary.student");
      const placement =
        (await this.repos.placements.findActiveByStudent(actor.id)) ??
        (await this.repos.placements.findLatestByStudent(actor.id));
      if (!placement) {
        return failure("no_active_placement", "You do not have a placement yet.");
      }
      const weeks = await this.repos.weeks.listByPlacement(placement.id);
      return success(summarize(placement, weeks));
    });
  }

  availableWeekStarts(actor: Actor, count: number = 16): Promise<Result<string[]>> {
    return this.safe("weeks.available", async () => {
      if (actor.role !== "student") return this.deny(actor, "weeks.available");
      const placement = await this.repos.placements.findActiveByStudent(actor.id);
      if (!placement) return success([]);
      const logged = new Set(
        (await this.repos.weeks.listByPlacement(placement.id)).map((week) => week.weekStart)
      );
      return success(
        recentWeekStarts(this.clock(), count).filter((start) => !logged.has(start))
      );
    });
  }

  submitWeek(actor: Actor, input: unknown): Promise<Result<WeekLog>> {
    return this.safe("week.submit", async () => {
      if (actor.role !== "student") return this.deny(actor, "week.submit");

      const placement = await this.repos.placements.findActiveByStudent(actor.id);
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
        return failure("invalid_input", "You cannot log a week that has not started yet.", {
          weekStart: ["You cannot log a week that has not started yet."],
        });
      }

      const inserted = await this.repos.weeks.insert(
        {
          placementId: placement.id,
          weekStart: parsed.data.weekStart,
          hours: parsed.data.hours,
          note: parsed.data.note,
        },
        this.clock()
      );
      if (!inserted.ok) {
        logger.warn("week.refused", {
          studentId: actor.id,
          reason: "duplicate_week",
          weekStart: parsed.data.weekStart,
        });
        return failure("duplicate_week", "This week is already logged.", {
          weekStart: ["This week is already logged."],
        });
      }

      logger.info("week.submitted", {
        placementId: placement.id,
        weekStart: inserted.week.weekStart,
        hours: inserted.week.hours,
      });
      return success(inserted.week);
    });
  }

  resubmitWeek(actor: Actor, logId: string, input: unknown): Promise<Result<WeekLog>> {
    return this.safe("week.resubmit", async () => {
      if (actor.role !== "student") return this.deny(actor, "week.resubmit");

      const log = await this.repos.weeks.findById(logId);
      if (!log) return this.deny(actor, "week.resubmit");
      const placement = await this.repos.placements.findById(log.placementId);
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

      const updated = await this.repos.weeks.updateIfStatus(log.id, "returned", {
        hours: parsed.data.hours,
        note: parsed.data.note,
        status: "submitted",
        supervisorComment: null,
        submittedAt: this.clock(),
        decidedAt: null,
      });
      if (!updated) return this.changedMeanwhile();

      logger.info("week.submitted", {
        placementId: placement.id,
        weekStart: updated.weekStart,
        hours: updated.hours,
        resubmitted: true,
      });
      return success(updated);
    });
  }

  decideWeek(actor: Actor, logId: string, decision: Decision): Promise<Result<WeekLog>> {
    return this.safe("week.decide", async () => {
      if (actor.role !== "supervisor") return this.deny(actor, "week.decide");

      const log = await this.repos.weeks.findById(logId);
      if (!log) return this.deny(actor, "week.decide");
      const placement = await this.repos.placements.findById(log.placementId);
      if (!placement || placement.supervisorId !== actor.id) {
        return this.deny(actor, "week.decide");
      }
      if (log.status !== "submitted") {
        return failure(
          "invalid_state",
          "Only a week that is waiting for review can be confirmed or returned."
        );
      }

      const now = this.clock();

      if (decision.action === "return") {
        const comment = returnCommentSchema.safeParse(decision.comment);
        if (!comment.success) {
          return failure("invalid_input", "Please write a comment for the student.", {
            comment: comment.error.issues.map((issue: { message: string }) => issue.message),
          });
        }
        const returned = await this.repos.weeks.updateIfStatus(log.id, "submitted", {
          status: "returned",
          supervisorComment: comment.data,
          decidedAt: now,
        });
        if (!returned) return this.changedMeanwhile();
        logger.info("week.returned", {
          placementId: placement.id,
          weekStart: returned.weekStart,
          supervisorId: actor.id,
        });
        return success(returned);
      }

      const confirmed = await this.repos.weeks.updateIfStatus(log.id, "submitted", {
        status: "confirmed",
        supervisorComment: null,
        decidedAt: now,
      });
      if (!confirmed) return this.changedMeanwhile();
      logger.info("week.confirmed", {
        placementId: placement.id,
        weekStart: confirmed.weekStart,
        hours: confirmed.hours,
        supervisorId: actor.id,
      });
      return success(confirmed);
    });
  }

  listForSupervisor(actor: Actor): Promise<Result<PlacementSummary[]>> {
    return this.safe("list.supervisor", async () => {
      if (actor.role !== "supervisor") return this.deny(actor, "list.supervisor");
      const placements = await this.repos.placements.listBySupervisor(actor.id);
      return success(await this.summaries(placements));
    });
  }

  listBelowRequired(actor: Actor): Promise<Result<PlacementSummary[]>> {
    return this.safe("list.coordinator", async () => {
      if (!canCoordinate(actor)) return this.deny(actor, "list.completed");
      const placements = await this.repos.placements.listByActive(true);
      const summaries = await this.summaries(placements);
      return success(
        summaries.filter((summary) => summary.confirmed < summary.placement.requiredHours)
      );
    });
  }

  listReadyToComplete(actor: Actor): Promise<Result<PlacementSummary[]>> {
    return this.safe("list.ready", async () => {
      if (!canCoordinate(actor)) return this.deny(actor, "list.coordinator");
      const placements = await this.repos.placements.listByActive(true);
      const summaries = await this.summaries(placements);
      return success(
        summaries.filter((summary) => summary.confirmed >= summary.placement.requiredHours)
      );
    });
  }

  listCompleted(actor: Actor): Promise<Result<PlacementSummary[]>> {
    return this.safe("list.completed", async () => {
      if (!canCoordinate(actor)) return this.deny(actor, "list.completed");
      const placements = await this.repos.placements.listByActive(false);
      return success(await this.summaries(placements));
    });
  }

    listEverything(actor: Actor): Promise<Result<PlacementSummary[]>> {
    return this.safe("list.everything", async () => {
      if (actor.role !== "admin") return this.deny(actor, "list.everything");
      const [active, closed] = await Promise.all([
        this.repos.placements.listByActive(true),
        this.repos.placements.listByActive(false),
      ]);
      return success(await this.summaries([...active, ...closed]));
    });
  }

  completePlacement(actor: Actor, placementId: string): Promise<Result<Placement>> {
    return this.safe("placement.complete", async () => {
      if (!canCoordinate(actor)) return this.deny(actor, "placement.complete");

      const placement = await this.repos.placements.findById(placementId);
      if (!placement) return this.deny(actor, "placement.complete");
      if (!placement.active) {
        return failure("invalid_state", "This placement is already closed.");
      }

      const weeks = await this.repos.weeks.listByPlacement(placement.id);
      const confirmed = confirmedHours(weeks);
      if (confirmed < placement.requiredHours) {
        return failure(
          "hours_not_met",
          `Confirmed hours are ${confirmed} of ${placement.requiredHours}. The placement cannot be completed yet.`
        );
      }

      const now = this.clock();
      const closed = await this.repos.placements.markCompleted(placement.id, now);
      if (!closed) {
        return failure("invalid_state", "This placement is already closed.");
      }

      logger.info("placement.completed", {
        placementId: placement.id,
        confirmedHours: confirmed,
        coordinatorId: actor.id,
      });
      return success({
        id: placement.id,
        studentId: placement.studentId,
        supervisorId: placement.supervisorId,
        employerId: placement.employerId,
        requiredHours: placement.requiredHours,
        active: false,
        completedAt: now.toISOString(),
      });
    });
  }
}