import { describe, expect, it } from "vitest";
import { readEnv } from "./env";

describe("environment values", () => {
  it("accepts good values", () => {
    const env = readEnv({
      SESSION_SECRET: "a".repeat(40),
      DEMO_PASSWORD: "Demo-Only-Pass-2026",
    });
    expect(env.SESSION_SECRET).toHaveLength(40);
  });

  it("names the broken value without printing it", () => {
    let message = "";
    try {
      readEnv({ SESSION_SECRET: "tooshort-value", DEMO_PASSWORD: "Demo-Only-Pass-2026" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("SESSION_SECRET");
    expect(message).not.toContain("tooshort-value");
  });
});