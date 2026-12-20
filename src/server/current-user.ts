import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role, User } from "../domain/entities";
import { ROLE_HOME } from "../domain/roles";
import { logger } from "../lib/logger";
import type { Authenticated } from "./auth-service";
import { getAuth } from "./runtime";
import { SESSION_COOKIE } from "./session";

const authenticate = cache(
  async (): Promise<{ auth: Authenticated | null; hadCookie: boolean }> => {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    const auth = await getAuth().authenticate(token);
    return { auth, hadCookie: Boolean(token) };
  }
);

export async function getCurrentUser(): Promise<User | null> {
  const { auth } = await authenticate();
  return auth ? auth.user : null;
}

export async function requireSignedIn(): Promise<Authenticated> {
  const { auth, hadCookie } = await authenticate();
  if (!auth) redirect(hadCookie ? "/login?reason=session" : "/login");
  return auth;
}

export async function requireAnyRole(roles: Role[]): Promise<User> {
  const { user } = await requireSignedIn();
  if (user.mustChangePassword) redirect("/change-password");
  if (!roles.includes(user.role)) {
    logger.warn("access.denied", {
      actorId: user.id,
      role: user.role,
      action: `page.${roles.join("+")}`,
    });
    redirect(ROLE_HOME[user.role]);
  }
  return user;
}

export async function requireRole(role: Role): Promise<User> {
  return requireAnyRole([role]);
}