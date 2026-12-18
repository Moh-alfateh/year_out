"use server";

import { revalidatePath } from "next/cache";
import { requireAnyRole } from "@/server/current-user";
import { getService } from "@/server/runtime";
import type { CompleteState } from "./state";

function text(formData: FormData, key: string, max: number): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.slice(0, max) : "";
}

export async function completePlacementAction(
  _previous: CompleteState,
  formData: FormData
): Promise<CompleteState> {
  const user = await requireAnyRole(["coordinator", "admin"])
  const placementId = text(formData, "placementId", 64);

  if (text(formData, "acknowledge", 3) !== "yes") {
    return { status: "error", message: "Tick the box to confirm that you understand." };
  }

  const result = await getService().completePlacement(user, placementId);
  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/coordinator");
  revalidatePath("/student");
  revalidatePath("/supervisor");
  return { status: "success", message: "Placement completed." };
}