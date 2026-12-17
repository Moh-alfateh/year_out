import { describe, expect, it } from "vitest";
import { createSeed } from "../../server/seed";
import { createMemoryRepositories } from "./memory";

describe("week repository", () => {
  it("refuses a second log for the same week of a placement", async () => {
    const { weeks } = createMemoryRepositories(createSeed());
    const result = await weeks.insert(
      {
        placementId: "pl-yusuf",
        weekStart: "2026-09-07",
        hours: 10,
        note: "Duplicate week attempt.",
      },
      new Date()
    );
    expect(result).toEqual({ ok: false, reason: "duplicate_week" });
  });

  it("changes a week only when its status is the expected one", async () => {
    const { weeks } = createMemoryRepositories(createSeed());
    const changes = {
      status: "confirmed" as const,
      supervisorComment: null,
      decidedAt: new Date(),
    };
    expect(await weeks.updateIfStatus("wk-1", "submitted", changes)).toBeNull();
    const updated = await weeks.updateIfStatus("wk-4", "submitted", changes);
    expect(updated?.status).toBe("confirmed");
  });

  it("lists the weeks of a placement in week order", async () => {
    const { weeks } = createMemoryRepositories(createSeed());
    const list = await weeks.listByPlacement("pl-yusuf");
    expect(list.map((week) => week.weekStart)).toEqual([
      "2026-09-07",
      "2026-09-14",
      "2026-09-21",
      "2026-09-28",
      "2026-10-05",
    ]);
  });
});

describe("placement repository", () => {
  it("returns the names together with the active placement of a student", async () => {
    const { placements } = createMemoryRepositories(createSeed());
    const placement = await placements.findActiveByStudent("user-layla");
    expect(placement?.studentName).toBe("Layla Al-Najjar");
    expect(placement?.employerName).toBe("Al-Mutawassit Logistics");
  });

  it("marks a placement completed only once", async () => {
    const { placements } = createMemoryRepositories(createSeed());
    expect(await placements.markCompleted("pl-layla", new Date())).toBe(true);
    expect(await placements.markCompleted("pl-layla", new Date())).toBe(false);
  });
});