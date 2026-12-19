import { describe, expect, it } from "vitest";
import {
  DEFAULT_PARAMS,
  hashPassword,
  needsRehash,
  spendTimeLikeAVerify,
  verifyPassword,
} from "./password";

const fast = { N: 1024, r: 8, p: 1 };

describe("password hashing", () => {
  it("accepts the right password and refuses a wrong one", async () => {
    const stored = await hashPassword("Blue-River-Lamp-2026", fast);
    expect(await verifyPassword("Blue-River-Lamp-2026", stored)).toBe(true);
    expect(await verifyPassword("Blue-River-Lamp-2027", stored)).toBe(false);
    expect(await verifyPassword("", stored)).toBe(false);
  });

  it("gives a different result every time, because of the random salt", async () => {
    const first = await hashPassword("Blue-River-Lamp-2026", fast);
    const second = await hashPassword("Blue-River-Lamp-2026", fast);
    expect(first).not.toBe(second);
    expect(first.startsWith("scrypt$1024$8$1$")).toBe(true);
  });

  it("never contains the password itself", async () => {
    const stored = await hashPassword("Blue-River-Lamp-2026", fast);
    expect(stored).not.toContain("Blue-River-Lamp-2026");
  });

  it("treats the same letters written in two Unicode forms as the same password", async () => {
    const stored = await hashPassword("caf\u00e9-long-password-1", fast);
    expect(await verifyPassword("cafe\u0301-long-password-1", stored)).toBe(true);
  });

  it("refuses broken or foreign hashes without throwing", async () => {
    for (const stored of ["", "plain", "scrypt$", "bcrypt$10$abc$def", "scrypt$1$8$1$AAAA$BBBB"]) {
      expect(await verifyPassword("Blue-River-Lamp-2026", stored)).toBe(false);
    }
  });

  it("refuses a hash that asks for an unsafe amount of memory", async () => {
    const stored = `scrypt$4294967296$8$1$${"A".repeat(22)}$${"A".repeat(86)}`;
    expect(await verifyPassword("Blue-River-Lamp-2026", stored)).toBe(false);
  });

  it("knows when a stored hash is weaker than today's setting", async () => {
    expect(needsRehash(await hashPassword("Blue-River-Lamp-2026", fast))).toBe(true);
    expect(needsRehash("not a hash")).toBe(true);
    expect(needsRehash(await hashPassword("Blue-River-Lamp-2026", DEFAULT_PARAMS))).toBe(false);
  });

  it("can spend time like a real check, without a result", async () => {
    await expect(spendTimeLikeAVerify("anything")).resolves.toBeUndefined();
  });
});