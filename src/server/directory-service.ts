import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Actor, Employer, PlacementDetails, Role, User } from "../domain/entities";
import type { ErrorCode, FieldErrors, Failure, Result } from "../domain/result";
import { createPlacementSchema, createUserSchema } from "../domain/schemas";
import { logger } from "../lib/logger";
import { timed } from "./timing";
import type { Repositories } from "../lib/repositories/types";
import {
  DEFAULT_PARAMS,
  generateTemporaryPassword,
  hashPassword,
  type ScryptParams,
} from "./password";

const KNOWN_ROLES: readonly string[] = ["student", "supervisor", "coordinator", "admin"];

export type CreatedUser = User & { temporaryPassword: string };
export type PersonRow = User & { hasActivePlacement: boolean };
export type PeopleOverview = { people: PersonRow[]; allowedRoles: Role[] };
export type PlacementOptions = {
  students: User[];
  supervisors: User[];
  employers: Employer[];
};

function failure(code: ErrorCode, message: string, fieldErrors?: FieldErrors): Failure {
  return fieldErrors
    ? { ok: false, code, message, fieldErrors }
    : { ok: false, code, message };
}

function success<T>(value: T): Result<T> {
  return { ok: true, value };
}

function fieldFailure(field: string, message: string): Failure {
  return failure("invalid_input", "Please fix the marked fields.", { [field]: [message] });
}

function canManage(actor: Actor): boolean {
  return actor.role === "coordinator" || actor.role === "admin";
}

function allowedRolesFor(actor: Actor): Role[] {
  if (actor.role === "admin") return ["student", "supervisor", "coordinator"];
  if (actor.role === "coordinator") return ["student", "supervisor"];
  return [];
}

export class DirectoryService {
  private repos: Repositories;
  private makeId: (prefix: string) => string;
  private hashParams: ScryptParams;

  constructor(
    repos: Repositories,
    makeId: (prefix: string) => string = (prefix) => `${prefix}-${randomUUID().slice(0, 8)}`,
    hashParams: ScryptParams = DEFAULT_PARAMS
  ) {
    this.repos = repos;
    this.makeId = makeId;
    this.hashParams = hashParams;
  }

  private deny(actor: Actor, action: string, extra: Record<string, unknown> = {}): Failure {
    logger.warn("access.denied", { actorId: actor.id, role: actor.role, action, ...extra });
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

  overview(actor: Actor): Promise<Result<PeopleOverview>> {
    return this.safe("people.overview", async () => {
      if (!canManage(actor)) return this.deny(actor, "people.overview");
      const allowedRoles = allowedRolesFor(actor);
      const [users, active] = await Promise.all([
        this.repos.users.listAll(),
        this.repos.placements.listByActive(true),
      ]);
      const withPlacement = new Set(active.map((placement) => placement.studentId));
      const people = users
        .filter((user) => allowedRoles.includes(user.role))
        .map((user) => ({ ...user, hasActivePlacement: withPlacement.has(user.id) }));
      return success({ people, allowedRoles });
    });
  }

  placementOptions(actor: Actor): Promise<Result<PlacementOptions>> {
    return this.safe("placement.options", async () => {
      if (!canManage(actor)) return this.deny(actor, "placement.options");
      const [users, active, employers] = await Promise.all([
        this.repos.users.listAll(),
        this.repos.placements.listByActive(true),
        this.repos.employers.list(),
      ]);
      const busy = new Set(active.map((placement) => placement.studentId));
      return success({
        students: users.filter(
          (user) => user.role === "student" && !user.blockedAt && !busy.has(user.id)
        ),
        supervisors: users.filter((user) => user.role === "supervisor" && !user.blockedAt),
        employers,
      });
    });
  }

  createUser(actor: Actor, input: unknown): Promise<Result<CreatedUser>> {
    return this.safe("user.create", async () => {
      if (!canManage(actor)) return this.deny(actor, "user.create");

      const allowed = allowedRolesFor(actor);
      const rawRole =
        typeof input === "object" && input !== null
          ? (input as Record<string, unknown>).role
          : undefined;
      if (
        typeof rawRole === "string" &&
        KNOWN_ROLES.includes(rawRole) &&
        !allowed.includes(rawRole as Role)
      ) {
        return this.deny(actor, "user.create", { attemptedRole: rawRole });
      }

      const parsed = createUserSchema.safeParse(input);
      if (!parsed.success) {
        return failure(
          "invalid_input",
          "Please fix the marked fields.",
          z.flattenError(parsed.error).fieldErrors
        );
      }

      if (await this.repos.users.findByEmail(parsed.data.email)) {
        return fieldFailure("email", "This email is already used.");
      }

      const temporaryPassword = generateTemporaryPassword();
      const created = await this.repos.users.create({
        id: this.makeId("user"),
        name: parsed.data.name,
        email: parsed.data.email,
        role: parsed.data.role,
        passwordHash: await hashPassword(temporaryPassword, this.hashParams),
        mustChangePassword: true,
      });
      if (!created.ok) {
        return fieldFailure("email", "This email is already used.");
      }

      logger.info("user.created", {
        actorId: actor.id,
        userId: created.user.id,
        role: created.user.role,
      });
      return success({ ...created.user, temporaryPassword });
    });
  }

  createPlacement(actor: Actor, input: unknown): Promise<Result<PlacementDetails>> {
    return this.safe("placement.create", async () => {
      if (!canManage(actor)) return this.deny(actor, "placement.create");

      const parsed = createPlacementSchema.safeParse(input);
      if (!parsed.success) {
        return failure(
          "invalid_input",
          "Please fix the marked fields.",
          z.flattenError(parsed.error).fieldErrors
        );
      }
      const data = parsed.data;

      const student = await this.repos.users.findById(data.studentId);
      if (!student || student.role !== "student") {
        return fieldFailure("studentId", "Choose a student.");
      }
      if (student.blockedAt) {
        return fieldFailure("studentId", "This account is blocked.");
      }

      const supervisor = await this.repos.users.findById(data.supervisorId);
      if (!supervisor || supervisor.role !== "supervisor") {
        return fieldFailure("supervisorId", "Choose a supervisor.");
      }

      if (await this.repos.placements.findActiveByStudent(student.id)) {
        return fieldFailure("studentId", "This student already has an active placement.");
      }

      let employerId = data.employerId;
      if (employerId !== "") {
        const employer = await this.repos.employers.findById(employerId);
        if (!employer) return fieldFailure("employerId", "Choose an employer from the list.");
      } else {
        const employer = await this.repos.employers.getOrCreate(
          this.makeId("emp"),
          data.newEmployerName
        );
        employerId = employer.id;
        if (employer.created) {
          logger.info("employer.created", {
            actorId: actor.id,
            employerId: employer.id,
            name: employer.name,
          });
        }
      }

      const created = await this.repos.placements.create({
        id: this.makeId("pl"),
        studentId: student.id,
        supervisorId: supervisor.id,
        employerId,
        requiredHours: data.requiredHours,
      });
      if (!created.ok) {
        return created.reason === "student_has_active_placement"
          ? fieldFailure("studentId", "This student already has an active placement.")
          : fieldFailure("supervisorId", "A student cannot supervise their own placement.");
      }

      logger.info("placement.created", {
        actorId: actor.id,
        placementId: created.placement.id,
        studentId: student.id,
        supervisorId: supervisor.id,
        employerId,
        requiredHours: data.requiredHours,
      });
      return success(created.placement);
    });
  }
}