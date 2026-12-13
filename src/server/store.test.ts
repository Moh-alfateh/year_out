import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "../domain/entities";
import type { ErrorCode, Result } from "../domain/result";
import { createSeed } from "./seed";
import { MemoryStore } from "./store";

const elif: Actor = { id: "user-elif", role: "student" };
const mert: Actor = { id: "user-mert", role: "student" };
const deniz: Actor = { id: "user-deniz", role: "supervisor" };
const burak: Actor = { id: "user-burak", role: "supervisor" };
const selin: Actor = { id: "user-selin", role: "coordinator" };

const newWeek = {
  weekStart: "2026-10-12",
  hours: 40,
  note: "Wrote the weekly stock report and fixed two import bugs.",
};

let store: MemoryStore;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  store = new MemoryStore(createSeed());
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
    const summary = unwrap(store.summaryForStudent(elif));
    expect(summary.confirmed).toBe(118);
    expect(summary.remaining).toBe(122);
  });
});

describe("submitting a week", () => {
  it("accepts a new week without changing the confirmed total", () => {
    const log = unwrap(store.submitWeek(elif, newWeek));
    expect(log.status).toBe("submitted");
    expect(unwrap(store.summaryForStudent(elif)).confirmed).toBe(118);
  });

  it("refuses a second log for the same week", () => {
    const result = store.submitWeek(elif, { ...newWeek, weekStart: "2026-09-07" });
    expect(codeOf(result)).toBe("duplicate_week");
    expect(unwrap(store.summaryForStudent(elif)).weeks).toHaveLength(5);
  });

  it("refuses a week over the cap", () => {
    const result = store.submitWeek(elif, { ...newWeek, hours: 49 });
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) expect(result.fieldErrors?.hours).toBeDefined();
  });

  it("refuses a supervisor who tries to log hours", () => {
    expect(codeOf(store.submitWeek(deniz, newWeek))).toBe("forbidden");
  });
});

describe("returned weeks", () => {
  it("stay out of the total until they are confirmed again", () => {
    const resent = unwrap(
      store.resubmitWeek(elif, "wk-3", {
        hours: 38,
        note: "Built the reporting dashboard charts and wrote the planning notes.",
      })
    );
    expect(resent.status).toBe("submitted");
    expect(unwrap(store.summaryForStudent(elif)).confirmed).toBe(118);

    unwrap(store.decideWeek(deniz, "wk-3", { action: "confirm" }));
    expect(unwrap(store.summaryForStudent(elif)).confirmed).toBe(156);
  });

  it("cannot be resent if they were not returned", () => {
    const result = store.resubmitWeek(elif, "wk-4", { hours: 40, note: "Trying to change it." });
    expect(codeOf(result)).toBe("invalid_state");
  });

  it("cannot be resent by another student", () => {
    const result = store.resubmitWeek(elif, "wk-6", {
      hours: 40,
      note: "This belongs to another student.",
    });
    expect(codeOf(result)).toBe("forbidden");
  });
});

describe("supervisor decisions", () => {
  it("adds a confirmed week to the total", () => {
    unwrap(store.decideWeek(deniz, "wk-4", { action: "confirm" }));
    expect(unwrap(store.summaryForStudent(elif)).confirmed).toBe(158);
  });

  it("needs a real comment to return a week", () => {
    const result = store.decideWeek(deniz, "wk-4", { action: "return", comment: "no" });
    expect(codeOf(result)).toBe("invalid_input");
  });

  it("does not allow a confirmed week to be returned", () => {
    const result = store.decideWeek(deniz, "wk-1", {
      action: "return",
      comment: "Please explain the first week.",
    });
    expect(codeOf(result)).toBe("invalid_state");
  });

  it("does not allow another supervisor to decide", () => {
    expect(codeOf(store.decideWeek(burak, "wk-4", { action: "confirm" }))).toBe("forbidden");
  });

  it("does not allow a student to decide", () => {
    expect(codeOf(store.decideWeek(elif, "wk-4", { action: "confirm" }))).toBe("forbidden");
  });
});

describe("coordinator", () => {
  it("lists only placements still below the required hours", () => {
    const names = unwrap(store.listBelowRequired(selin)).map((s) => s.studentName);
    expect(names).toEqual(["Elif Kaya"]);
  });

  it("is the only role that can see that list", () => {
    expect(codeOf(store.listBelowRequired(elif))).toBe("forbidden");
  });

  it("refuses to complete a placement before the hours are met", () => {
    const result = store.completePlacement(selin, "pl-elif");
    expect(codeOf(result)).toBe("hours_not_met");
  });

  it("completes a placement that met the hours and closes it for new logs", () => {
    unwrap(store.completePlacement(selin, "pl-mert"));
    expect(codeOf(store.submitWeek(mert, newWeek))).toBe("no_active_placement");
    expect(unwrap(store.listBelowRequired(selin))).toHaveLength(1);
  });
});