import { describe, expect, it } from "vitest";
import { readArgs } from "./args";

describe("command line arguments", () => {
  it("reads values and joins a name that was split into words", () => {
    expect(readArgs(["--email", "a@b.test", "--name", "Mohammed", "Alfateh"])).toEqual({
      email: "a@b.test",
      name: "Mohammed Alfateh",
    });
  });

  it("gives an empty value to a flag without one", () => {
    expect(readArgs(["--email"])).toEqual({ email: "" });
  });
});