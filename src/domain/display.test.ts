import { describe, expect, it } from "vitest";
import { formatHours } from "./hours";
import { formatDay, formatWeekRange, recentWeekStarts } from "./week";

describe("week display", () => {
  it("lists recent Mondays, newest first", () => {
    expect(recentWeekStarts(new Date("2026-12-15T10:00:00Z"), 3)).toEqual([
      "2026-12-14",
      "2026-12-07",
      "2026-11-30",
    ]);
  });

  it("writes a week inside one month", () => {
    expect(formatWeekRange("2026-09-07")).toBe("7 Sep to 13 Sep 2026");
  });

  it("writes a week that crosses a month or a year", () => {
    expect(formatWeekRange("2026-09-28")).toBe("28 Sep to 4 Oct 2026");
    expect(formatWeekRange("2026-12-28")).toBe("28 Dec 2026 to 3 Jan 2027");
  });

  it("shows whole hours without decimals", () => {
    expect(formatHours(40)).toBe("40");
    expect(formatHours(7.5)).toBe("7.5");
  });

  it("writes the day of a timestamp", () => {
    expect(formatDay("2026-12-15T10:00:00.000Z")).toBe("15 Dec 2026");
  });
});