"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/domain/roles";
import { loginSchema } from "@/domain/schemas";
import { readEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { checkLogin } from "@/server/auth";
import { getCurrentUser } from "@/server/current-user";
import { assertFakeAuthAllowed } from "@/server/guard";
import { getStore } from "@/server/runtime";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
} from "@/server/session";
import type { LoginState } from "./state";

export async function loginAction(
  _previous: LoginState,
  formData: FormData
): Promise<LoginState> {
  const typedEmail = formData.get("email");
  const email = typeof typedEmail === "string" ? typedEmail.slice(0, 254) : "";

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Enter a valid email and your password.", email };
  }

  assertFakeAuthAllowed();
  const env = readEnv();
  const user = checkLogin(
    getStore(),
    parsed.data.email,
    parsed.data.password,
    env.DEMO_PASSWORD
  );
  if (!user) {
    return { error: "The email or password is wrong.", email };
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(user.id, env.SESSION_SECRET), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  redirect(ROLE_HOME[user.role]);
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  if (user) logger.info("auth.logout", { userId: user.id });
  redirect("/login");
}