"use server";

import { revalidatePath } from "next/cache";
import { requireAnyRole } from "@/server/current-user";
import { getDirectoryService } from "@/server/runtime";
import type { PeopleFormState } from "./state";

function text(formData: FormData, key: string, max: number): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.slice(0, max) : "";
}

function toNumber(raw: string): number {
  return raw.trim() === "" ? Number.NaN : Number(raw);
}

export async function createPersonAction(
  _previous: PeopleFormState,
  formData: FormData
): Promise<PeopleFormState> {
  const actor = await requireAnyRole(["coordinator", "admin"]);
  const values = {
    name: text(formData, "name", 200),
    email: text(formData, "email", 300),
    role: text(formData, "role", 20),
  };

  const result = await getDirectoryService().createUser(actor, values);
  if (!result.ok) {
    return {
      status: "error",
      message: result.message,
      fieldErrors: result.fieldErrors ?? {},
      values,
    };
  }

  revalidatePath("/people");
  return {
    status: "success",
    message: `Account created for ${result.value.name}. Temporary password: ${result.value.temporaryPassword} (shown only once). Give it to the person now. They must choose their own password at the first sign in.`,
    fieldErrors: {},
    values: {},
  };
}

export async function createPlacementAction(
  _previous: PeopleFormState,
  formData: FormData
): Promise<PeopleFormState> {
  const actor = await requireAnyRole(["coordinator", "admin"]);
  const values = {
    studentId: text(formData, "studentId", 64),
    supervisorId: text(formData, "supervisorId", 64),
    employerId: text(formData, "employerId", 64),
    newEmployerName: text(formData, "newEmployerName", 200),
    requiredHours: text(formData, "requiredHours", 8),
  };

  const result = await getDirectoryService().createPlacement(actor, {
    ...values,
    requiredHours: toNumber(values.requiredHours),
  });
  if (!result.ok) {
    return {
      status: "error",
      message: result.message,
      fieldErrors: result.fieldErrors ?? {},
      values,
    };
  }

  revalidatePath("/people");
  revalidatePath("/coordinator");
  return {
    status: "success",
    message: `Placement created for ${result.value.studentName}.`,
    fieldErrors: {},
    values: {},
  };
}