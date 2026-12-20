import { createHash, randomBytes } from "node:crypto";
import { checkPasswordPolicy } from "../domain/password-policy";
import type { User } from "../domain/entities";
import type { ErrorCode, FieldErrors, Failure, Result } from "../domain/result";
import { logger } from "../lib/logger";
import type { Repositories } from "../lib/repositories/types";
import {
  DEFAULT_PARAMS,
  hashPassword,
  needsRehash,
  spendTimeLikeAVerify,
  verifyPassword,
  type ScryptParams,
} from "./password";

export const SESSION_IDLE_MS = 30 * 60 * 1000;
export const SESSION_ABSOLUTE_MS = 8 * 60 * 60 * 1000;

const TOUCH_AFTER_MS = 60 * 1000;
const TOKEN_MIN_LENGTH = 32;
const TOKEN_MAX_LENGTH = 128;

export type LoginOutcome =
  | { status: "ok"; user: User; token: string; mustChangePassword: boolean }
  | { status: "wrong" }
  | { status: "blocked" }
  | { status: "unavailable" };

export type Authenticated = { user: User; tokenHash: string };

type AuthOptions = { clock?: () => Date; hashParams?: ScryptParams };

function failure(code: ErrorCode, message: string, fieldErrors?: FieldErrors): Failure {
  return fieldErrors
    ? { ok: false, code, message, fieldErrors }
    : { ok: false, code, message };
}

function success<T>(value: T): Result<T> {
  return { ok: true, value };
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export class AuthService {
  private repos: Repositories;
  private clock: () => Date;
  private hashParams: ScryptParams;

  constructor(repos: Repositories, options: AuthOptions = {}) {
    this.repos = repos;
    this.clock = options.clock ?? (() => new Date());
    this.hashParams = options.hashParams ?? DEFAULT_PARAMS;
  }

  async login(email: string, password: string): Promise<LoginOutcome> {
    try {
      const normalized = email.trim().toLowerCase();
      const credentials = await this.repos.users.findCredentialsByEmail(normalized);

      if (!credentials || !credentials.passwordHash) {
        await spendTimeLikeAVerify(password);
        logger.warn("auth.login.failure", {
          email: normalized.slice(0, 100),
          reason: credentials ? "no_password_set" : "unknown_email",
        });
        return { status: "wrong" };
      }

      const matches = await verifyPassword(password, credentials.passwordHash);
      if (!matches) {
        logger.warn("auth.login.failure", {
          email: normalized.slice(0, 100),
          reason: "wrong_password",
        });
        return { status: "wrong" };
      }

      if (credentials.user.blockedAt) {
        logger.warn("auth.login.blocked", { userId: credentials.user.id });
        return { status: "blocked" };
      }

      if (needsRehash(credentials.passwordHash)) {
        await this.repos.users.replacePasswordHash(
          credentials.user.id,
          await hashPassword(password, this.hashParams)
        );
      }

      const now = this.clock();
      const token = randomBytes(32).toString("base64url");
      await this.repos.sessions.create({
        tokenHash: hashToken(token),
        userId: credentials.user.id,
        createdAt: now,
        expiresAt: new Date(now.getTime() + SESSION_ABSOLUTE_MS),
      });

      logger.info("auth.login.success", {
        userId: credentials.user.id,
        role: credentials.user.role,
      });
      return {
        status: "ok",
        user: credentials.user,
        token,
        mustChangePassword: credentials.mustChangePassword,
      };
    } catch (error) {
      logger.error("app.error", { action: "login", error });
      return { status: "unavailable" };
    }
  }

  async authenticate(token: string | undefined): Promise<Authenticated | null> {
    if (!token || token.length < TOKEN_MIN_LENGTH || token.length > TOKEN_MAX_LENGTH) {
      return null;
    }
    try {
      const tokenHash = hashToken(token);
      const now = this.clock();
      const session = await this.repos.sessions.findActive(tokenHash, now);
      if (!session) return null;

      const idleFor = now.getTime() - Date.parse(session.lastSeenAt);
      if (idleFor > SESSION_IDLE_MS) {
        await this.repos.sessions.revoke(tokenHash, now);
        return null;
      }

      const user = await this.repos.users.findById(session.userId);
      if (!user || user.blockedAt) {
        await this.repos.sessions.revoke(tokenHash, now);
        return null;
      }

      if (idleFor > TOUCH_AFTER_MS) {
        await this.repos.sessions.touch(tokenHash, now);
      }
      return { user, tokenHash };
    } catch (error) {
      logger.error("app.error", { action: "authenticate", error });
      return null;
    }
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    try {
      const tokenHash = hashToken(token);
      const now = this.clock();
      const session = await this.repos.sessions.findActive(tokenHash, now);
      await this.repos.sessions.revoke(tokenHash, now);
      if (session) logger.info("auth.logout", { userId: session.userId });
    } catch (error) {
      logger.error("app.error", { action: "logout", error });
    }
  }

  async changePassword(
    auth: Authenticated,
    currentPassword: string,
    newPassword: string
  ): Promise<Result<true>> {
    try {
      const credentials = await this.repos.users.findCredentialsById(auth.user.id);
      if (!credentials || !credentials.passwordHash) {
        return failure("forbidden", "You are not allowed to do this.");
      }

      const matches = await verifyPassword(currentPassword, credentials.passwordHash);
      if (!matches) {
        logger.warn("auth.password.failure", { userId: auth.user.id });
        return failure("invalid_input", "Please fix the marked fields.", {
          currentPassword: ["The current password is wrong."],
        });
      }

      const problems = checkPasswordPolicy(newPassword, {
        email: auth.user.email,
        name: auth.user.name,
      });
      if (newPassword === currentPassword) {
        problems.push("Choose a password that is different from the current one.");
      }
      if (problems.length > 0) {
        return failure("invalid_input", "Please fix the marked fields.", {
          newPassword: problems,
        });
      }

      const now = this.clock();
      await this.repos.users.setPassword(
        auth.user.id,
        await hashPassword(newPassword, this.hashParams),
        false,
        now
      );
      const ended = await this.repos.sessions.revokeAllForUser(
        auth.user.id,
        now,
        auth.tokenHash
      );
      logger.info("auth.password.changed", {
        userId: auth.user.id,
        endedOtherSessions: ended,
      });
      return success(true as const);
    } catch (error) {
      logger.error("app.error", { action: "change-password", error });
      return failure(
        "unavailable",
        "Something went wrong on our side. Please try again in a moment."
      );
    }
  }
}