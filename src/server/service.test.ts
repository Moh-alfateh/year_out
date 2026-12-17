import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "../domain/entities";
import type { ErrorCode, Result } from "../domain/result";
import { createMemoryRepositories } from "../lib/repositories/memory";
import { createSeed } from "./seed";
import { PlacementService } from "./service";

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

const fixedNow = () => new Date("2026-12-15T10:00:00Z");

let service: PlacementService;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  service = new PlacementService(createMemoryRepositories(createSeed()), fixedNow);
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
  it("counts only confirmed weeks", async () => {
    const summary = unwrap(await service.summaryForStudent(yusuf));
    expect(summary.confirmed).toBe(118);
    expect(summary.remaining).toBe(122);
  });
});

describe("submitting a week", () => {
  it("accepts a new week without changing the confirmed total", async () => {
    const log = unwrap(await service.submitWeek(yusuf, newWeek));
    expect(log.status).toBe("submitted");
    expect(unwrap(await service.summaryForStudent(yusuf)).confirmed).toBe(118);
  });

  it("refuses a second log for the same week", async () => {
    const result = await service.submitWeek(yusuf, { ...newWeek, weekStart: "2026-09-07" });
    expect(codeOf(result)).toBe("duplicate_week");
    expect(unwrap(await service.summaryForStudent(yusuf)).weeks).toHaveLength(5);
  });

  it("refuses a week over the cap", async () => {
    const result = await service.submitWeek(yusuf, { ...newWeek, hours: 49 });
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) expect(result.fieldErrors?.hours).toBeDefined();
  });

  it("refuses a supervisor who tries to log hours", async () => {
    expect(codeOf(await service.submitWeek(khaled, newWeek))).toBe("forbidden");
  });
});

describe("returned weeks", () => {
  it("stay out of the total until they are confirmed again", async () => {
    const resent = unwrap(
      await service.resubmitWeek(yusuf, "wk-3", {
        hours: 38,
        note: "Built the reporting dashboard charts and wrote the planning notes.",
      })
    );
    expect(resent.status).toBe("submitted");
    expect(unwrap(await service.summaryForStudent(yusuf)).confirmed).toBe(118);

    unwrap(await service.decideWeek(khaled, "wk-3", { action: "confirm" }));
    expect(unwrap(await service.summaryForStudent(yusuf)).confirmed).toBe(156);
  });

  it("cannot be resent if they were not returned", async () => {
    const result = await service.resubmitWeek(yusuf, "wk-4", {
      hours: 40,
      note: "Trying to change it.",
    });
    expect(codeOf(result)).toBe("invalid_state");
  });

  it("cannot be resent by another student", async () => {
    const result = await service.resubmitWeek(yusuf, "wk-6", {
      hours: 40,
      note: "This belongs to another student.",
    });
    expect(codeOf(result)).toBe("forbidden");
  });
});

describe("supervisor decisions", () => {
  it("adds a confirmed week to the total", async () => {
    unwrap(await service.decideWeek(khaled, "wk-4", { action: "confirm" }));
    expect(unwrap(await service.summaryForStudent(yusuf)).confirmed).toBe(158);
  });

  it("needs a real comment to return a week", async () => {
    const result = await service.decideWeek(khaled, "wk-4", { action: "return", comment: "no" });
    expect(codeOf(result)).toBe("invalid_input");
  });

  it("does not allow a confirmed week to be returned", async () => {
    const result = await service.decideWeek(khaled, "wk-1", {
      action: "return",
      comment: "Please explain the first week.",
    });
    expect(codeOf(result)).toBe("invalid_state");
  });

  it("does not decide the same week twice", async () => {
    unwrap(await service.decideWeek(khaled, "wk-4", { action: "confirm" }));
    const second = await service.decideWeek(khaled, "wk-4", { action: "confirm" });
    expect(codeOf(second)).toBe("invalid_state");
    expect(unwrap(await service.summaryForStudent(yusuf)).confirmed).toBe(158);
  });

  it("does not allow another supervisor to decide", async () => {
    expect(codeOf(await service.decideWeek(rana, "wk-4", { action: "confirm" }))).toBe(
      "forbidden"
    );
  });

  it("does not allow a student to decide", async () => {
    expect(codeOf(await service.decideWeek(yusuf, "wk-4", { action: "confirm" }))).toBe(
      "forbidden"
    );
  });
});

describe("coordinator", () => {
  it("lists only placements still below the required hours", async () => {
    const names = unwrap(await service.listBelowRequired(salma)).map((s) => s.studentName);
    expect(names).toEqual(["Yusuf Al-Hamdan"]);
  });

  it("is the only role that can see that list", async () => {
    expect(codeOf(await service.listBelowRequired(yusuf))).toBe("forbidden");
  });

  it("refuses to complete a placement before the hours are met", async () => {
    const result = await service.completePlacement(salma, "pl-yusuf");
    expect(codeOf(result)).toBe("hours_not_met");
  });

  it("completes a placement that met the hours and closes it for new logs", async () => {
    unwrap(await service.completePlacement(salma, "pl-layla"));
    expect(codeOf(await service.submitWeek(layla, newWeek))).toBe("no_active_placement");
    expect(unwrap(await service.listBelowRequired(salma))).toHaveLength(1);
  });
});

describe("weeks that can be logged", () => {
  it("refuses a week that has not started yet", async () => {
    const result = await service.submitWeek(yusuf, { ...newWeek, weekStart: "2026-12-21" });
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) expect(result.fieldErrors?.weekStart).toBeDefined();
  });

  it("accepts the current week", async () => {
    const result = await service.submitWeek(yusuf, { ...newWeek, weekStart: "2026-12-14" });
    expect(codeOf(result)).toBe("ok");
  });

  it("offers only recent weeks that are not logged yet", async () => {
    const options = unwrap(await service.availableWeekStarts(yusuf, 12));
    expect(options[0]).toBe("2026-12-14");
    expect(options).not.toContain("2026-10-05");
    expect(options).not.toContain("2026-09-28");
    expect(options).toHaveLength(10);
  });

  it("offers nothing after the placement is completed", async () => {
    unwrap(await service.completePlacement(salma, "pl-layla"));
    expect(unwrap(await service.availableWeekStarts(layla))).toEqual([]);
  });
});

describe("supervisor list", () => {
  it("shows only the supervisor's own student", async () => {
    const own = unwrap(await service.listForSupervisor(khaled)).map((s) => s.studentName);
    expect(own).toEqual(["Yusuf Al-Hamdan"]);
    const other = unwrap(await service.listForSupervisor(rana)).map((s) => s.studentName);
    expect(other).toEqual(["Layla Al-Najjar"]);
  });

  it("is closed to students and coordinators", async () => {
    expect(codeOf(await service.listForSupervisor(yusuf))).toBe("forbidden");
    expect(codeOf(await service.listForSupervisor(salma))).toBe("forbidden");
  });

  it("returns a waiting week to the student with the comment", async () => {
    unwrap(
      await service.decideWeek(khaled, "wk-4", {
        action: "return",
        comment: "Please add the pull request link.",
      })
    );
    const summary = unwrap(await service.summaryForStudent(yusuf));
    const week = summary.weeks.find((w) => w.id === "wk-4");
    expect(week?.status).toBe("returned");
    expect(week?.supervisorComment).toBe("Please add the pull request link.");
    expect(summary.confirmed).toBe(118);
  });
});

describe("coordinator overview", () => {
  it("shows who is ready to complete", async () => {
    const ready = unwrap(await service.listReadyToComplete(salma)).map((s) => s.studentName);
    expect(ready).toEqual(["Layla Al-Najjar"]);
  });

  it("moves a completed placement to the completed list", async () => {
    unwrap(await service.completePlacement(salma, "pl-layla"));
    expect(unwrap(await service.listReadyToComplete(salma))).toHaveLength(0);
    const completed = unwrap(await service.listCompleted(salma));
    expect(completed.map((s) => s.studentName)).toEqual(["Layla Al-Najjar"]);
    expect(completed[0].placement.completedAt).not.toBeNull();
  });

  it("keeps these lists closed to other roles", async () => {
    expect(codeOf(await service.listReadyToComplete(khaled))).toBe("forbidden");
    expect(codeOf(await service.listCompleted(yusuf))).toBe("forbidden");
  });

  it("does not let a placement be completed twice", async () => {
    unwrap(await service.completePlacement(salma, "pl-layla"));
    expect(codeOf(await service.completePlacement(salma, "pl-layla"))).toBe("invalid_state");
  });
});

describe("failures of the data layer", () => {
  it("shows a friendly message and never the raw database error", async () => {
    const repos = createMemoryRepositories(createSeed());
    repos.placements.findActiveByStudent = async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:55432 password authentication failed");
    };
    const broken = new PlacementService(repos, fixedNow);

    const result = await broken.summaryForStudent(yusuf);
    expect(codeOf(result)).toBe("unavailable");
    if (!result.ok) {
      expect(result.message).not.toContain("ECONNREFUSED");
      expect(result.message).not.toContain("password");
    }
  });
});