import type { FieldErrors } from "@/domain/result";

export type AccessState = {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: FieldErrors;
  reason: string;
};

export const emptyAccessState: AccessState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  reason: "",
};