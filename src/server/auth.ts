import { createHash, timingSafeEqual } from "node:crypto";
import type { User } from "../domain/entities";
import { logger } from "../lib/logger";
import type { MemoryStore } from "./store";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function samePassword(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected));
}

export function checkLogin(
  store: MemoryStore,
  email: string,
  password: string,
  demoPassword: string
): User | null {
  const user = store.findUserByEmail(email);
  const passwordMatches = samePassword(password, demoPassword);

  if (!user || !passwordMatches) {
    logger.warn("auth.login.failure", {
      email: email.trim().toLowerCase().slice(0, 100),
      reason: user ? "wrong_password" : "unknown_email",
    });
    return null;
  }

  logger.info("auth.login.success", { userId: user.id, role: user.role });
  return user;
}