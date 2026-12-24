import { afterEach, describe, expect, it, vi } from "vitest";
import { timed } from "./timing";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("slow request timer", () => {
  it("logs a slow call with its name and time", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let clock = 0;
    const result = await timed(
      "list.everything",
      async () => {
        clock += 900;
        return "done";
      },
      { now: () => clock }
    );
    expect(result).toBe("done");
    const written = JSON.stringify(warn.mock.calls);
    expect(written).toContain("app.slow");
    expect(written).toContain("list.everything");
  });

  it("stays silent for a fast call", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let clock = 0;
    await timed(
      "list.users",
      async () => {
        clock += 100;
      },
      { now: () => clock }
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it("still reports a slow call that fails, and passes the error on", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let clock = 0;
    await expect(
      timed(
        "week.submit",
        async () => {
          clock += 900;
          throw new Error("boom");
        },
        { now: () => clock }
      )
    ).rejects.toThrow("boom");
    expect(warn).toHaveBeenCalledTimes(1);
  });
});