import { describe, expect, it } from "vitest";
import { isCheckViolation, isUniqueViolation } from "./pg-errors";

describe("unique violation detection", () => {
  it("finds the violation, also inside a wrapped error", () => {
    const inner = Object.assign(new Error("duplicate"), {
      code: "23505",
      constraint_name: "week_logs_one_per_week",
    });
    const outer = new Error("Failed query", { cause: inner });
    expect(isUniqueViolation(inner, "week_logs_one_per_week")).toBe(true);
    expect(isUniqueViolation(outer, "week_logs_one_per_week")).toBe(true);
  });

  it("ignores other constraints and other errors", () => {
    const other = Object.assign(new Error("duplicate"), {
      code: "23505",
      constraint_name: "users_email_key",
    });
    expect(isUniqueViolation(other, "week_logs_one_per_week")).toBe(false);
    expect(isUniqueViolation(new Error("boom"), "week_logs_one_per_week")).toBe(false);
    expect(isUniqueViolation("text", "week_logs_one_per_week")).toBe(false);
  });
});

describe("check violation detection", () => {
  it("tells a check violation from a unique violation", () => {
    const check = Object.assign(new Error("check"), {
      code: "23514",
      constraint_name: "placements_student_is_not_supervisor",
    });
    const unique = Object.assign(new Error("duplicate"), {
      code: "23505",
      constraint_name: "placements_student_is_not_supervisor",
    });
    expect(isCheckViolation(check, "placements_student_is_not_supervisor")).toBe(true);
    expect(isCheckViolation(unique, "placements_student_is_not_supervisor")).toBe(false);
  });
});