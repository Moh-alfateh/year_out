import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "../domain/entities";
import type { ErrorCode, Result } from "../domain/result";
import { createMemoryRepositories } from "../lib/repositories/memory";
import { createSeed } from "./seed";
import { PlacementService } from "./service";

const admin: Actor = { id: "user-admin", role: "admin" };
const yusuf: Actor = { id: "user-yusuf", role: "student" };
const khaled: Actor = { id: "user-khaled", role: "supervisor" };
const salma: Actor = { id: "user-salma", role: "coordinator" };

let service: PlacementService;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  service = new PlacementService(
    createMemoryRepositories(createSeed()),
    () => new Date("2026-12-18T10:00:00Z")
  );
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

describe("admin overview", () => {
  it("lists every placement with its weeks, active and completed", async () => {
    unwrap(await service.completePlacement(admin, "pl-layla"));
    const all = unwrap(await service.listEverything(admin));
    expect(all.map((item) => item.studentName).sort()).toEqual([
      "Layla Al-Najjar",
      "Yusuf Al-Hamdan",
    ]);
    const layla = all.find((item) => item.placement.id === "pl-layla");
    expect(layla?.placement.active).toBe(false);
    expect(layla?.weeks).toHaveLength(6);
  });

  it("shows the same confirmed total as the student sees", async () => {
    const all = unwrap(await service.listEverything(admin));
    const seen = unwrap(await service.summaryForStudent(yusuf));
    expect(all.find((item) => item.placement.id === "pl-yusuf")?.confirmed).toBe(seen.confirmed);
  });

  it("is closed to every other role", async () => {
    for (const actor of [yusuf, khaled, salma]) {
      expect(codeOf(await service.listEverything(actor))).toBe("forbidden");
    }
  });

  it("is read only: the admin still cannot log hours or confirm weeks", async () => {
    const week = { weekStart: "2026-12-14", hours: 40, note: "Trying to write hours as admin." };
    expect(codeOf(await service.submitWeek(admin, week))).toBe("forbidden");
    expect(codeOf(await service.decideWeek(admin, "wk-4", { action: "confirm" }))).toBe(
      "forbidden"
    );
  });
});