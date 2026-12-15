import type { FieldErrors } from "@/domain/result";

export type ReviewState = {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: FieldErrors;
  comment: string;
};

export const emptyReviewState: ReviewState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  comment: "",
};