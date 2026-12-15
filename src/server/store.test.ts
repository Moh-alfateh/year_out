import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "../domain/entities";
import type { ErrorCode, Result } from "../domain/result";
import { createSeed } from "./seed";
import { MemoryStore } from "./store";

const yusuf: Actor = { id: "user-yusuf", role: "student" };
const layla: Actor = { id: "user-layla", role: "student" };
const khaled: Actor = { id: "user-khaled", role: "supervisor" };
const rana: Actor = { id: "user-rana", role: "supervisor" };
const salma: Actor = { id: "user-salma", role: "coordinator" };

const newWeek = {
  weekStart: "2026-10-12",
  hours: 40,
  note: "Wrote the weekly stock report and fixed two import bugs.",
};

let store: MemoryStore;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  store = new MemoryStore(createSeed(), () => new Date("2026-12-15T10:00:00Z"));
});

afterEach(() => {
  vi.restoreAllMocks();
});

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`);
  return result.value;
}

function codeOf<T>(result: Result<T>): ErrorCode | "ok" {
  return result.ok ? "ok" : result.code;
}

describe("student total", () => {
  it("counts only confirmed weeks", () => {
    const summary = unwrap(store.summaryForStudent(yusuf));
    expect(summary.confirmed).toBe(118);
    expect(summary.remaining).toBe(122);
  });
});

describe("submitting a week", () => {
  it("accepts a new week without changing the confirmed total", () => {
    const log = unwrap(store.submitWeek(yusuf, newWeek));
    expect(log.status).toBe("submitted");
    expect(unwrap(store.summaryForStudent(yusuf)).confirmed).toBe(118);
  });

  it("refuses a second log for the same week", () => {
    const result = store.submitWeek(yusuf, { ...newWeek, weekStart: "2026-09-07" });
    expect(codeOf(result)).toBe("duplicate_week");
    expect(unwrap(store.summaryForStudent(yusuf)).weeks).toHaveLength(5);
  });

  it("refuses a week over the cap", () => {
    const result = store.submitWeek(yusuf, { ...newWeek, hours: 49 });
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) expect(result.fieldErrors?.hours).toBeDefined();
  });

  it("refuses a supervisor who tries to log hours", () => {
    expect(codeOf(store.submitWeek(khaled, newWeek))).toBe("forbidden");
  });
});

describe("returned weeks", () => {
  it("stay out of the total until they are confirmed again", () => {
    const resent = unwrap(
      store.resubmitWeek(yusuf, "wk-3", {
        hours: 38,
        note: "Built the reporting dashboard charts and wrote the planning notes.",
      })
    );
    expect(resent.status).toBe("submitted");
    expect(unwrap(store.summaryForStudent(yusuf)).confirmed).toBe(118);

    unwrap(store.decideWeek(khaled, "wk-3", { action: "confirm" }));
    expect(unwrap(store.summaryForStudent(yusuf)).confirmed).toBe(156);
  });

  it("cannot be resent if they were not returned", () => {
    const result = store.resubmitWeek(yusuf, "wk-4", { hours: 40, note: "Trying to change it." });
    expect(codeOf(result)).toBe("invalid_state");
  });

  it("cannot be resent by another student", () => {
    const result = store.resubmitWeek(yusuf, "wk-6", {
      hours: 40,
      note: "This belongs to another student.",
    });
    expect(codeOf(result)).toBe("forbidden");
  });
});

describe("supervisor decisions", () => {
  it("adds a confirmed week to the total", () => {
    unwrap(store.decideWeek(khaled, "wk-4", { action: "confirm" }));
    expect(unwrap(store.summaryForStudent(yusuf)).confirmed).toBe(158);
  });

  it("needs a real comment to return a week", () => {
    const result = store.decideWeek(khaled, "wk-4", { action: "return", comment: "no" });
    expect(codeOf(result)).toBe("invalid_input");
  });

  it("does not allow a confirmed week to be returned", () => {
    const result = store.decideWeek(khaled, "wk-1", {
      action: "return",
      comment: "Please explain the first week.",
    });
    expect(codeOf(result)).toBe("invalid_state");
  });

  it("does not allow another supervisor to decide", () => {
    expect(codeOf(store.decideWeek(rana, "wk-4", { action: "confirm" }))).toBe("forbidden");
  });

  it("does not allow a student to decide", () => {
    expect(codeOf(store.decideWeek(yusuf, "wk-4", { action: "confirm" }))).toBe("forbidden");
  });
});

describe("coordinator", () => {
  it("lists only placements still below the required hours", () => {
    const names = unwrap(store.listBelowRequired(salma)).map((s) => s.studentName);
    expect(names).toEqual(["Yusuf Al-Hamdan"]);
  });

  it("is the only role that can see that list", () => {
    expect(codeOf(store.listBelowRequired(yusuf))).toBe("forbidden");
  });

  it("refuses to complete a placement before the hours are met", () => {
    const result = store.completePlacement(salma, "pl-yusuf");
    expect(codeOf(result)).toBe("hours_not_met");
  });

  it("completes a placement that met the hours and closes it for new logs", () => {
    unwrap(store.completePlacement(salma, "pl-layla"));
    expect(codeOf(store.submitWeek(layla, newWeek))).toBe("no_active_placement");
    expect(unwrap(store.listBelowRequired(salma))).toHaveLength(1);
  });
});

describe("weeks that can be logged", () => {
  it("refuses a week that has not started yet", () => {
    const result = store.submitWeek(yusuf, { ...newWeek, weekStart: "2026-12-21" });
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) expect(result.fieldErrors?.weekStart).toBeDefined();
  });

  it("accepts the current week", () => {
    const result = store.submitWeek(yusuf, { ...newWeek, weekStart: "2026-12-14" });
    expect(codeOf(result)).toBe("ok");
  });

  it("offers only recent weeks that are not logged yet", () => {
    const options = unwrap(store.availableWeekStarts(yusuf, 12));
    expect(options[0]).toBe("2026-12-14");
    expect(options).not.toContain("2026-10-05");
    expect(options).not.toContain("2026-09-28");
    expect(options).toHaveLength(10);
  });

  it("offers nothing after the placement is completed", () => {
    unwrap(store.completePlacement(salma, "pl-layla"));
    expect(unwrap(store.availableWeekStarts(layla))).toEqual([]);
  });
});
describe("supervisor list", () => {
  it("shows only the supervisor's own student", () => {
    const own = unwrap(store.listForSupervisor(khaled)).map((s) => s.studentName);
    expect(own).toEqual(["Yusuf Al-Hamdan"]);
    const other = unwrap(store.listForSupervisor(rana)).map((s) => s.studentName);
    expect(other).toEqual(["Layla Al-Najjar"]);
  });

  it("is closed to students and coordinators", () => {
    expect(codeOf(store.listForSupervisor(yusuf))).toBe("forbidden");
    expect(codeOf(store.listForSupervisor(salma))).toBe("forbidden");
  });

  it("returns a waiting week to the student with the comment", () => {
    unwrap(
      store.decideWeek(khaled, "wk-4", {
        action: "return",
        comment: "Please add the pull request link.",
      })
    );
    const summary = unwrap(store.summaryForStudent(yusuf));
    const week = summary.weeks.find((w) => w.id === "wk-4");
    expect(week?.status).toBe("returned");
    expect(week?.supervisorComment).toBe("Please add the pull request link.");
    expect(summary.confirmed).toBe(118);
  });
});
describe("coordinator overview", () => {
  it("shows who is ready to complete", () => {
    const ready = unwrap(store.listReadyToComplete(salma)).map((s) => s.studentName);
    expect(ready).toEqual(["Layla Al-Najjar"]);
  });

  it("moves a completed placement to the completed list", () => {
    unwrap(store.completePlacement(salma, "pl-layla"));
    expect(unwrap(store.listReadyToComplete(salma))).toHaveLength(0);
    const completed = unwrap(store.listCompleted(salma));
    expect(completed.map((s) => s.studentName)).toEqual(["Layla Al-Najjar"]);
    expect(completed[0].placement.completedAt).not.toBeNull();
  });

  it("keeps these lists closed to other roles", () => {
    expect(codeOf(store.listReadyToComplete(khaled))).toBe("forbidden");
    expect(codeOf(store.listCompleted(yusuf))).toBe("forbidden");
  });

  it("does not let a placement be completed twice", () => {
    unwrap(store.completePlacement(salma, "pl-layla"));
    expect(codeOf(store.completePlacement(salma, "pl-layla"))).toBe("invalid_state");
  });
});