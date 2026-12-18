import type { FieldErrors } from "@/domain/result";

export type PeopleFormState = {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: FieldErrors;
  values: Record<string, string>;
};

export const emptyPeopleState: PeopleFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  values: {},
};