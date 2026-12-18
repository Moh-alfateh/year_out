"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/current-user";
import { getAdminService } from "@/server/runtime";
import type { AccessState } from "./state";

function text(formData: FormData, key: string, max: number): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.slice(0, max) : "";
}

export async function accessAction(
  _previous: AccessState,
  formData: FormData
): Promise<AccessState> {
  const admin = await requireRole("admin");
  const userId = text(formData, "userId", 64);
  const intent = text(formData, "intent", 10);
  const reason = text(formData, "reason", 400);

  if (intent !== "block" && intent !== "unblock") {
    return { status: "error", message: "Choose block or unblock.", fieldErrors: {}, reason };
  }

  const service = getAdminService();
  const result =
    intent === "block"
      ? await service.blockUser(admin, userId, reason)
      : await service.unblockUser(admin, userId);
  if (!result.ok) {
    return {
      status: "error",
      message: result.message,
      fieldErrors: result.fieldErrors ?? {},
      reason,
    };
  }

  revalidatePath("/admin");
  return {
    status: "success",
    message: intent === "block" ? "Account blocked." : "Account unblocked.",
    fieldErrors: {},
    reason: "",
  };
}