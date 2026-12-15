import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkLogin } from "./auth";
import { assertFakeAuthAllowed } from "./guard";
import { createSeed } from "./seed";
import { MemoryStore } from "./store";

const demoPassword = "Demo-Only-Pass-2026";
let store: MemoryStore;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  store = new MemoryStore(createSeed());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("login check", () => {
  it("signs in a known user and ignores case and spaces in the email", () => {
    const user = checkLogin(store, " YUSUF.ALHAMDAN@yearout.test ", demoPassword, demoPassword);
    expect(user?.id).toBe("user-yusuf");
  });

  it("refuses a wrong password and never writes it to the log", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const user = checkLogin(store, "yusuf.alhamdan@yearout.test", "Wrong-Guess-123", demoPassword);
    expect(user).toBeNull();
    const written = JSON.stringify(warn.mock.calls);
    expect(written).toContain("auth.login.failure");
    expect(written).not.toContain("Wrong-Guess-123");
  });

  it("refuses an unknown email", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(checkLogin(store, "nobody@yearout.test", demoPassword, demoPassword)).toBeNull();
  });
});

describe("fake login guard", () => {
  it("blocks production and allows development", () => {
    expect(() => assertFakeAuthAllowed("production")).toThrow();
    expect(() => assertFakeAuthAllowed("development")).not.toThrow();
  });
});