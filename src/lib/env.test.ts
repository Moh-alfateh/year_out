import { describe, expect, it } from "vitest";
import { readEnv } from "./env";

const url = "postgresql://yearout:yearout_dev_only@localhost:55432/yearout";

describe("environment values", () => {
  it("accepts a good database address", () => {
    expect(readEnv({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it("names the broken value without printing it", () => {
    let message = "";
    try {
      readEnv({ DATABASE_URL: "secret-not-a-url-value" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain("secret-not-a-url-value");
  });
});