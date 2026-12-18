import { describe, expect, it } from "vitest";
import { formatDateTime } from "./week";

describe("date and time display", () => {
  it("writes day, month, year and the time in UTC", () => {
    expect(formatDateTime("2026-12-18T08:16:02.746Z")).toBe("18 Dec 2026, 08:16 UTC");
  });
});