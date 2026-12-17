import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepositories } from "../lib/repositories/memory";
import { checkLogin } from "./auth";
import { assertFakeAuthAllowed } from "./guard";
import { createSeed } from "./seed";
import { PlacementService } from "./service";

const demoPassword = "Demo-Only-Pass-2026";
let service: PlacementService;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  service = new PlacementService(createMemoryRepositories(createSeed()));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("login check", () => {
  it("signs in a known user and ignores case and spaces in the email", async () => {
    const user = await checkLogin(
      service,
      " YUSUF.ALHAMDAN@yearout.test ",
      demoPassword,
      demoPassword
    );
    expect(user?.id).toBe("user-yusuf");
  });

  it("refuses a wrong password and never writes it to the log", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const user = await checkLogin(
      service,
      "yusuf.alhamdan@yearout.test",
      "Wrong-Guess-123",
      demoPassword
    );
    expect(user).toBeNull();
    const written = JSON.stringify(warn.mock.calls);
    expect(written).toContain("auth.login.failure");
    expect(written).not.toContain("Wrong-Guess-123");
  });

  it("refuses an unknown email", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(
      await checkLogin(service, "nobody@yearout.test", demoPassword, demoPassword)
    ).toBeNull();
  });
});

describe("fake login guard", () => {
  it("blocks production and allows development", () => {
    expect(() => assertFakeAuthAllowed("production")).toThrow();
    expect(() => assertFakeAuthAllowed("development")).not.toThrow();
  });
});