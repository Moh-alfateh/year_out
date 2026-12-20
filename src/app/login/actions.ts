"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/domain/roles";
import { loginSchema } from "@/domain/schemas";
import { getAuth } from "@/server/runtime";
import { SESSION_COOKIE, sessionCookieOptions } from "@/server/session";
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

  const outcome = await getAuth().login(parsed.data.email, parsed.data.password);
  if (outcome.status === "unavailable") {
    return {
      error: "Sign in is not available right now. Please try again in a moment.",
      email,
    };
  }
  if (outcome.status === "blocked") {
    return {
      error: "This account is blocked. Please contact the administrator.",
      email,
    };
  }
  if (outcome.status !== "ok") {
    return { error: "The email or password is wrong.", email };
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, outcome.token, sessionCookieOptions());
  redirect(outcome.mustChangePassword ? "/change-password" : ROLE_HOME[outcome.user.role]);
}

export async function logoutAction(): Promise<void> {
  const jar = await cookies();
  await getAuth().logout(jar.get(SESSION_COOKIE)?.value);
  jar.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  redirect("/login");
}