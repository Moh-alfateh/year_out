import { z } from "zod";
import type { Actor, AuditEvent, User } from "../domain/entities";
import type { ErrorCode, FieldErrors, Failure, Result } from "../domain/result";
import { logger } from "../lib/logger";
import { timed } from "./timing";
import type { Repositories } from "../lib/repositories/types";

export const AUDIT_PAGE_SIZE = 10;

export type AuditScope = "security" | "all";

export type AuditPageView = {
  rows: AuditEvent[];
  total: number;
  page: number;
  pageCount: number;
};

const blockReasonSchema = z
  .string()
  .trim()
  .min(5, "Write the reason (at least 5 characters).")
  .max(300, "Keep the reason under 300 characters.");

function failure(code: ErrorCode, message: string, fieldErrors?: FieldErrors): Failure {
  return fieldErrors
    ? { ok: false, code, message, fieldErrors }
    : { ok: false, code, message };
}

function success<T>(value: T): Result<T> {
  return { ok: true, value };
}

export class AdminService {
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

  listAuditEvents(
    actor: Actor,
    scope: AuditScope,
    requestedPage: number
  ): Promise<Result<AuditPageView>> {
    return this.safe("admin.events", async () => {
      if (actor.role !== "admin") return this.deny(actor, "admin.events");

      const securityOnly = scope === "security";
      const first = await this.repos.audit.list({
        securityOnly,
        limit: AUDIT_PAGE_SIZE,
        offset: 0,
      });
      const pageCount = Math.max(1, Math.ceil(first.total / AUDIT_PAGE_SIZE));
      const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), pageCount);
      if (page === 1) {
        return success({ rows: first.rows, total: first.total, page, pageCount });
      }

      const current = await this.repos.audit.list({
        securityOnly,
        limit: AUDIT_PAGE_SIZE,
        offset: (page - 1) * AUDIT_PAGE_SIZE,
      });
      return success({ rows: current.rows, total: current.total, page, pageCount });
    });
  }

  listUsers(actor: Actor): Promise<Result<User[]>> {
    return this.safe("admin.users", async () => {
      if (actor.role !== "admin") return this.deny(actor, "admin.users");
      return success(await this.repos.users.listAll());
    });
  }

  blockUser(actor: Actor, targetId: string, reason: string): Promise<Result<User>> {
    return this.safe("admin.block", async () => {
      if (actor.role !== "admin") return this.deny(actor, "admin.block");

      const target = await this.repos.users.findById(targetId);
      if (!target) return failure("invalid_state", "This person was not found.");

      if (target.role === "admin") {
        logger.warn("access.denied", {
          actorId: actor.id,
          role: actor.role,
          action: "admin.block.admin",
          targetId,
        });
        return failure("forbidden", "Administrators cannot be blocked.");
      }
      if (target.blockedAt) {
        return failure("invalid_state", "This account is already blocked.");
      }

      const parsed = blockReasonSchema.safeParse(reason);
      if (!parsed.success) {
        return failure("invalid_input", "Please write the reason.", {
          reason: parsed.error.issues.map((issue: { message: string }) => issue.message),
        });
      }

      const now = this.clock();
      const changed = await this.repos.users.setBlocked(target.id, now, parsed.data);
      if (!changed) return failure("invalid_state", "This person was not found.");

      logger.warn("user.blocked", {
        actorId: actor.id,
        targetId: target.id,
        reason: parsed.data,
      });
      return success({ ...target, blockedAt: now.toISOString(), blockedReason: parsed.data });
    });
  }

  unblockUser(actor: Actor, targetId: string): Promise<Result<User>> {
    return this.safe("admin.unblock", async () => {
      if (actor.role !== "admin") return this.deny(actor, "admin.unblock");

      const target = await this.repos.users.findById(targetId);
      if (!target) return failure("invalid_state", "This person was not found.");
      if (!target.blockedAt) {
        return failure("invalid_state", "This account is not blocked.");
      }

      const changed = await this.repos.users.setBlocked(target.id, null, null);
      if (!changed) return failure("invalid_state", "This person was not found.");

      logger.info("user.unblocked", { actorId: actor.id, targetId: target.id });
      return success({ ...target, blockedAt: null, blockedReason: null });
    });
  }
}