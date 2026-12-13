import { describe, expect, it } from "vitest";
import { createSessionToken, readSessionToken } from "./session";

const secret = "test-secret-with-at-least-32-characters-long";
const now = Date.UTC(2026, 11, 14, 9, 0, 0);

describe("session token", () => {
  it("returns the user id for a fresh token", () => {
    const token = createSessionToken("user-elif", secret, now);
    expect(readSessionToken(token, secret, now + 1000)).toBe("user-elif");
  });

  it("rejects a token signed with another secret", () => {
    const token = createSessionToken("user-elif", secret, now);
    expect(
      readSessionToken(token, "another-secret-with-at-least-32-characters", now)
    ).toBeNull();
  });

  it("rejects a token whose content was changed", () => {
    const token = createSessionToken("user-elif", secret, now);
    const signature = token.split(".")[1];
    const forged = Buffer.from(
      JSON.stringify({ userId: "user-selin", exp: Math.floor(now / 1000) + 3600 })
    ).toString("base64url");
    expect(readSessionToken(`${forged}.${signature}`, secret, now)).toBeNull();
  });

  it("rejects an expired token", () => {
    const token = createSessionToken("user-elif", secret, now);
    expect(readSessionToken(token, secret, now + 9 * 60 * 60 * 1000)).toBeNull();
  });

  it("rejects empty and broken values", () => {
    for (const value of [undefined, "", "abc", "a.b", "a.b.c"]) {
      expect(readSessionToken(value, secret, now)).toBeNull();
    }
  });
});