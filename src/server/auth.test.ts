import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepositories } from "../lib/repositories/memory";
import type { Repositories } from "../lib/repositories/types";
import { checkLogin } from "./auth";
import { assertFakeAuthAllowed } from "./guard";
import { createSeed } from "./seed";
import { PlacementService } from "./service";

const demoPassword = "Demo-Only-Pass-2026";
let repos: Repositories;
let service: PlacementService;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  repos = createMemoryRepositories(createSeed());
  service = new PlacementService(repos);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("login check", () => {
  it("signs in a known user and ignores case and spaces in the email", async () => {
    const result = await checkLogin(
      service,
      " YUSUF.ALHAMDAN@yearout.test ",
      demoPassword,
      demoPassword
    );
    expect(result.status).toBe("ok");
    if (result.status === "ok") expect(result.user.id).toBe("user-yusuf");
  });

  it("refuses a wrong password and never writes it to the log", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await checkLogin(
      service,
      "yusuf.alhamdan@yearout.test",
      "Wrong-Guess-123",
      demoPassword
    );
    expect(result.status).toBe("wrong");
    const written = JSON.stringify(warn.mock.calls);
    expect(written).toContain("auth.login.failure");
    expect(written).not.toContain("Wrong-Guess-123");
  });

  it("refuses an unknown email", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await checkLogin(service, "nobody@yearout.test", demoPassword, demoPassword);
    expect(result.status).toBe("wrong");
  });

  it("tells a blocked person only after the right password", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await repos.users.setBlocked("user-yusuf", new Date(), "Test block for the login.");

    const right = await checkLogin(
      service,
      "yusuf.alhamdan@yearout.test",
      demoPassword,
      demoPassword
    );
    expect(right.status).toBe("blocked");
    expect(JSON.stringify(warn.mock.calls)).toContain("auth.login.blocked");

    const wrong = await checkLogin(
      service,
      "yusuf.alhamdan@yearout.test",
      "Wrong-Guess-123",
      demoPassword
    );
    expect(wrong.status).toBe("wrong");
  });
});

describe("fake login guard", () => {
  it("blocks production and allows development", () => {
    expect(() => assertFakeAuthAllowed("production")).toThrow();
    expect(() => assertFakeAuthAllowed("development")).not.toThrow();
  });
});