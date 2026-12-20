import { describe, expect, it } from "vitest";
import { generateTemporaryPassword } from "./password";

describe("temporary passwords", () => {
  it("has four groups of four easy-to-read characters", () => {
    expect(generateTemporaryPassword()).toMatch(/^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
  });

  it("is different every time", () => {
    const seen = new Set(Array.from({ length: 50 }, () => generateTemporaryPassword()));
    expect(seen.size).toBe(50);
  });
});