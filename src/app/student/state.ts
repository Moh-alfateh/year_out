import type { FieldErrors } from "@/domain/result";

export type FormValues = { weekStart: string; hours: string; note: string };

export type FormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: FieldErrors;
  values: FormValues;
};

export const emptyValues: FormValues = { weekStart: "", hours: "", note: "" };

export const emptyFormState: FormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  values: emptyValues,
};