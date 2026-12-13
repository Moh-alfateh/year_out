import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, User } from "../domain/entities";
import { ROLE_HOME } from "../domain/roles";
import { readEnv } from "../lib/env";
import { logger } from "../lib/logger";
import { getStore } from "./runtime";
import { SESSION_COOKIE, readSessionToken } from "./session";

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const userId = readSessionToken(
    jar.get(SESSION_COOKIE)?.value,
    readEnv().SESSION_SECRET
  );
  if (!userId) return null;
  return getStore().findUserById(userId) ?? null;
}

export async function requireRole(role: Role): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== role) {
    logger.warn("access.denied", {
      actorId: user.id,
      role: user.role,
      action: `page.${role}`,
    });
    redirect(ROLE_HOME[user.role]);
  }
  return user;
}