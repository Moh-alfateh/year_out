import type { FieldErrors } from "@/domain/result";

export type PasswordFormState = {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: FieldErrors;
};

export const emptyPasswordState: PasswordFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};