import { describe, expect, it } from "vitest";
import { confirmedHours, isBelowRequired, remainingHours } from "./hours";
import type { WeekEntry } from "./rules";
import { weeklyLogSchema } from "./schemas";
import { isMondayDate, weekStartOf } from "./week";

const weeks: WeekEntry[] = [
  { weekStart: "2026-09-07", hours: 40, status: "confirmed" },
  { weekStart: "2026-09-14", hours: 40, status: "confirmed" },
  { weekStart: "2026-09-21", hours: 40, status: "returned" },
  { weekStart: "2026-09-28", hours: 40, status: "submitted" },
  { weekStart: "2026-10-05", hours: 38, status: "confirmed" },
];

describe("confirmed hours", () => {
  it("adds only confirmed weeks", () => {
    expect(confirmedHours(weeks)).toBe(118);
  });

  it("removes a returned week from the total until it is confirmed again", () => {
    const fixed = weeks.map((week) =>
      week.weekStart === "2026-09-21" ? { ...week, status: "confirmed" as const } : week
    );
    expect(confirmedHours(weeks)).toBe(118);
    expect(confirmedHours(fixed)).toBe(158);
  });

  it("shows what is still missing against the agreement", () => {
    expect(remainingHours(240, weeks)).toBe(122);
    expect(isBelowRequired(240, weeks)).toBe(true);
  });
});

describe("weeks", () => {
  it("finds the Monday of any day", () => {
    expect(weekStartOf(new Date("2026-09-10T15:00:00Z"))).toBe("2026-09-07");
    expect(weekStartOf(new Date("2026-09-13T23:59:00Z"))).toBe("2026-09-07");
    expect(weekStartOf(new Date("2026-09-14T00:00:00Z"))).toBe("2026-09-14");
  });

  it("accepts only real Mondays", () => {
    expect(isMondayDate("2026-09-07")).toBe(true);
    expect(isMondayDate("2026-09-08")).toBe(false);
    expect(isMondayDate("2026-02-30")).toBe(false);
    expect(isMondayDate("not a date")).toBe(false);
  });
});

describe("weekly log input", () => {
  const valid = {
    weekStart: "2026-09-07",
    hours: 40,
    note: "Built the invoice export for the finance team.",
  };

  it("accepts a good log", () => {
    expect(weeklyLogSchema.safeParse(valid).success).toBe(true);
  });

  it("refuses a week over the cap", () => {
    expect(weeklyLogSchema.safeParse({ ...valid, hours: 49 }).success).toBe(false);
    expect(weeklyLogSchema.safeParse({ ...valid, hours: 48 }).success).toBe(true);
  });

  it("refuses odd hours, zero hours and a short note", () => {
    expect(weeklyLogSchema.safeParse({ ...valid, hours: 7.3 }).success).toBe(false);
    expect(weeklyLogSchema.safeParse({ ...valid, hours: 0 }).success).toBe(false);
    expect(weeklyLogSchema.safeParse({ ...valid, note: "work" }).success).toBe(false);
  });

  it("refuses a week that does not start on Monday", () => {
    expect(weeklyLogSchema.safeParse({ ...valid, weekStart: "2026-09-09" }).success).toBe(false);
  });
});