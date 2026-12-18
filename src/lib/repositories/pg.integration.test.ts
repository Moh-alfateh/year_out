import { config } from "dotenv";
import { afterAll, describe, expect, it } from "vitest";
import { closeDb } from "../db/client";
import { createPgRepositories } from "./index";

config({ path: ".env.local" });

const enabled = process.env.RUN_DB_TESTS === "1";

describe.runIf(enabled)("PostgreSQL repositories (seeded database)", () => {
  afterAll(async () => {
    await closeDb();
  });

  it("finds a seeded user by email", async () => {
    const user = await createPgRepositories().users.findByEmail("yusuf.alhamdan@yearout.test");
    expect(user?.name).toBe("Yusuf Al-Hamdan");
    expect(user?.role).toBe("student");
  });

  it("returns hours as numbers and orders weeks by date", async () => {
    const weeks = await createPgRepositories().weeks.listByPlacement("pl-yusuf");
    expect(weeks.map((week) => week.weekStart)).toEqual([
      "2026-09-07",
      "2026-09-14",
      "2026-09-21",
      "2026-09-28",
      "2026-10-05",
    ]);
    expect(weeks[0].hours).toBe(40);
  });

  it("maps the unique constraint to a duplicate week result", async () => {
    const result = await createPgRepositories().weeks.insert(
      {
        placementId: "pl-yusuf",
        weekStart: "2026-09-07",
        hours: 10,
        note: "Duplicate week attempt for the test.",
      },
      new Date()
    );
    expect(result).toEqual({ ok: false, reason: "duplicate_week" });
  });
});