"use server";

import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/domain/roles";
import { requireSignedIn } from "@/server/current-user";
import { getAuth } from "@/server/runtime";
import type { PasswordFormState } from "./state";

function text(formData: FormData, key: string, max: number): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.slice(0, max) : "";
}

export async function changePasswordAction(
  _previous: PasswordFormState,
  formData: FormData
): Promise<PasswordFormState> {
  const auth = await requireSignedIn();
  const current = text(formData, "currentPassword", 200);
  const next = text(formData, "newPassword", 200);
  const repeated = text(formData, "confirmPassword", 200);

  if (next !== repeated) {
    return {
      status: "error",
      message: "Please fix the marked fields.",
      fieldErrors: { confirmPassword: ["The two new passwords are not the same."] },
    };
  }

  const result = await getAuth().changePassword(auth, current, next);
  if (!result.ok) {
    return {
      status: "error",
      message: result.message,
      fieldErrors: result.fieldErrors ?? {},
    };
  }

  redirect(ROLE_HOME[auth.user.role]);
}