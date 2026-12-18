import { createHash, timingSafeEqual } from "node:crypto";
import type { User } from "../domain/entities";
import { logger } from "../lib/logger";

export type UserLookup = {
  findUserByEmail(email: string): Promise<User | null>;
};

export type LoginResult =
  | { status: "ok"; user: User }
  | { status: "wrong" }
  | { status: "blocked" };

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function samePassword(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected));
}

export async function checkLogin(
  lookup: UserLookup,
  email: string,
  password: string,
  demoPassword: string
): Promise<LoginResult> {
  const user = await lookup.findUserByEmail(email);
  const passwordMatches = samePassword(password, demoPassword);

  if (!user || !passwordMatches) {
    logger.warn("auth.login.failure", {
      email: email.trim().toLowerCase().slice(0, 100),
      reason: user ? "wrong_password" : "unknown_email",
    });
    return { status: "wrong" };
  }

  if (user.blockedAt) {
    logger.warn("auth.login.blocked", { userId: user.id });
    return { status: "blocked" };
  }

  logger.info("auth.login.success", { userId: user.id, role: user.role });
  return { status: "ok", user };
}