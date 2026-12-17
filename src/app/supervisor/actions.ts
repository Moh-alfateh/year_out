"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/current-user";
import { getService } from "@/server/runtime";
import type { ReviewState } from "./state";

function text(formData: FormData, key: string, max: number): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.slice(0, max) : "";
}

export async function decideWeekAction(
  _previous: ReviewState,
  formData: FormData
): Promise<ReviewState> {
  const user = await requireRole("supervisor");
  const logId = text(formData, "logId", 64);
  const decision = text(formData, "decision", 10);
  const comment = text(formData, "comment", 600);

  if (decision !== "confirm" && decision !== "return") {
    return { status: "error", message: "Choose confirm or return.", fieldErrors: {}, comment };
  }

  const result = await getService().decideWeek(
    user,
    logId,
    decision === "confirm" ? { action: "confirm" } : { action: "return", comment }
  );
  if (!result.ok) {
    return {
      status: "error",
      message: result.message,
      fieldErrors: result.fieldErrors ?? {},
      comment,
    };
  }

  revalidatePath("/supervisor");
  revalidatePath("/student");
  revalidatePath("/coordinator");
  return {
    status: "success",
    message: decision === "confirm" ? "Week confirmed." : "Week returned to the student.",
    fieldErrors: {},
    comment: "",
  };
}