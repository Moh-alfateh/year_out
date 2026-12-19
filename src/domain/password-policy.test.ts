import { describe, expect, it } from "vitest";
import { checkPasswordPolicy } from "./password-policy";

const context = { email: "yusuf.alhamdan@yearout.test", name: "Yusuf Al-Hamdan" };

describe("password policy", () => {
  it("accepts a long password that is not about the person", () => {
    expect(checkPasswordPolicy("Blue-River-Lamp-2026", context)).toEqual([]);
  });

  it("asks for at least 12 characters", () => {
    expect(checkPasswordPolicy("Short-1", context)).toContain("Use at least 12 characters.");
  });

  it("refuses very long passwords", () => {
    expect(checkPasswordPolicy("a-B".repeat(60), context)).toContain("Use at most 128 characters.");
  });

  it("refuses common passwords, whatever the capital letters and symbols", () => {
    expect(checkPasswordPolicy("Password-1234", context)).toContain("This password is too common.");
    expect(checkPasswordPolicy("QWERTY123456", context)).toContain("This password is too common.");
  });

  it("refuses one repeated character", () => {
    expect(checkPasswordPolicy("aaaaaaaaaaaaaaa", context)).toContain("Do not repeat one character.");
  });

  it("refuses the name or the email of the person", () => {
    expect(checkPasswordPolicy("yusuf.alhamdan-2026!", context)).toContain(
      "Do not use the first part of your email in the password."
    );
    expect(checkPasswordPolicy("Hamdan-Is-The-Best-1", context)).toContain(
      "Do not use your name in the password."
    );
  });
});