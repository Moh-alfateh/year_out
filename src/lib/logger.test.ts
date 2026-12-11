import { afterEach, describe, expect, it, vi } from "vitest";
import { logger, redact } from "./logger";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("redact", () => {
  it("hides sensitive keys at any depth", () => {
    const result = redact({
      email: "sara.demir@example.com",
      password: "Winter2026!",
      nested: { sessionToken: "abc123", ok: 1 },
    });
    expect(result).toEqual({
      email: "sara.demir@example.com",
      password: "[redacted]",
      nested: { sessionToken: "[redacted]", ok: 1 },
    });
  });

  it("hides the password inside a connection string", () => {
    const result = redact({
      message: "failed postgresql://postgres:Secret9@db.example.com:5432/postgres",
    });
    expect(JSON.stringify(result)).not.toContain("Secret9");
    expect(JSON.stringify(result)).toContain("[redacted]");
  });

  it("shortens very long text", () => {
    const result = redact({ note: "a".repeat(1000) });
    expect(String(result.note).length).toBeLessThan(400);
  });
});

describe("logger", () => {
  it("writes one JSON line and marks security events", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    logger.warn("auth.login.failure", {
      email: "sara.demir@example.com",
      password: "wrong-one",
    });
    const entry = JSON.parse(spy.mock.calls[0][0] as string);
    expect(entry.event).toBe("auth.login.failure");
    expect(entry.security).toBe(true);
    expect(entry.data.password).toBe("[redacted]");
  });

  it("keeps a line break in a note from splitting the log line", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    logger.info("week.submitted", { note: "first line\nsecond line" });
    expect(String(spy.mock.calls[0][0])).not.toContain("\n");
  });
});