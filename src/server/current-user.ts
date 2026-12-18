import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, User } from "../domain/entities";
import { ROLE_HOME } from "../domain/roles";
import { readEnv } from "../lib/env";
import { logger } from "../lib/logger";
import { getService } from "./runtime";
import { SESSION_COOKIE, readSessionToken } from "./session";

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const userId = readSessionToken(
    jar.get(SESSION_COOKIE)?.value,
    readEnv().SESSION_SECRET
  );
  if (!userId) return null;

  try {
    const user = await getService().findUserById(userId);
    if (!user || user.blockedAt) return null;
    return user;
  } catch (error) {
    logger.error("app.error", { action: "current-user", error });
    return null;
  }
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