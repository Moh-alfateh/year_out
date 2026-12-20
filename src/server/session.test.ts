import { describe, expect, it } from "vitest";
import { sessionCookieOptions } from "./session";

describe("session cookie", () => {
  it("is deleted when the browser closes: no expiry date and no max age", () => {
    const options = sessionCookieOptions("development") as Record<string, unknown>;
    expect(options.maxAge).toBeUndefined();
    expect(options.expires).toBeUndefined();
  });

  it("cannot be read by scripts and is not sent along with requests from other sites", () => {
    const options = sessionCookieOptions("development");
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
  });

  it("travels only over HTTPS in production", () => {
    expect(sessionCookieOptions("production").secure).toBe(true);
    expect(sessionCookieOptions("development").secure).toBe(false);
  });
});