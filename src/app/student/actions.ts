"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/current-user";
import { getService } from "@/server/runtime";
import { emptyValues, type FormState } from "./state";

function text(formData: FormData, key: string, max: number): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.slice(0, max) : "";
}

function toHours(raw: string): number {
  return raw.trim() === "" ? Number.NaN : Number(raw);
}

export async function submitWeekAction(
  _previous: FormState,
  formData: FormData
): Promise<FormState> {
  const user = await requireRole("student");
  const values = {
    weekStart: text(formData, "weekStart", 10),
    hours: text(formData, "hours", 8),
    note: text(formData, "note", 1200),
  };

  const result = await getService().submitWeek(user, {
    weekStart: values.weekStart,
    hours: toHours(values.hours),
    note: values.note,
  });
  if (!result.ok) {
    return { status: "error", message: result.message, fieldErrors: result.fieldErrors ?? {}, values };
  }

  revalidatePath("/student");
  return {
    status: "success",
    message: "Week sent to your supervisor for review.",
    fieldErrors: {},
    values: emptyValues,
  };
}

export async function resubmitWeekAction(
  _previous: FormState,
  formData: FormData
): Promise<FormState> {
  const user = await requireRole("student");
  const logId = text(formData, "logId", 64);
  const values = {
    weekStart: "",
    hours: text(formData, "hours", 8),
    note: text(formData, "note", 1200),
  };

  const result = await getService().resubmitWeek(user, logId, {
    hours: toHours(values.hours),
    note: values.note,
  });
  if (!result.ok) {
    return { status: "error", message: result.message, fieldErrors: result.fieldErrors ?? {}, values };
  }

  revalidatePath("/student");
  return {
    status: "success",
    message: "Week sent again for review.",
    fieldErrors: {},
    values: emptyValues,
  };
}