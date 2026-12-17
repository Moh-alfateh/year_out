export type ErrorCode =
  | "invalid_input"
  | "duplicate_week"
  | "no_active_placement"
  | "forbidden"
  | "invalid_state"
  | "hours_not_met"
  | "unavailable";

export type FieldErrors = Record<string, string[] | undefined>;

export type Failure = {
  ok: false;
  code: ErrorCode;
  message: string;
  fieldErrors?: FieldErrors;
};

export type Success<T> = { ok: true; value: T };

export type Result<T> = Success<T> | Failure;