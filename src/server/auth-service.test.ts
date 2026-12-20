import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepositories } from "../lib/repositories/memory";
import type { Repositories } from "../lib/repositories/types";
import { AuthService, SESSION_ABSOLUTE_MS, SESSION_IDLE_MS } from "./auth-service";
import { hashPassword } from "./password";
import { createSeed } from "./seed";

const fast = { N: 1024, r: 8, p: 1 };
const password = "Blue-River-Lamp-2026";
const newPassword = "Green-Hill-Window-2027";
const minute = 60 * 1000;
const start = new Date("2026-12-20T10:00:00Z");

let repos: Repositories;
let now: Date;
let service: AuthService;

beforeEach(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  now = new Date(start);
  repos = createMemoryRepositories(createSeed());
  service = new AuthService(repos, { clock: () => now, hashParams: fast });
  const hash = await hashPassword(password, fast);
  await repos.users.setPassword("user-yusuf", hash, false, now);
  await repos.users.setPassword("user-khaled", hash, true, now);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function later(minutes: number) {
  now = new Date(start.getTime() + minutes * minute);
}

async function signIn(email = "yusuf.alhamdan@yearout.test") {
  const outcome = await service.login(email, password);
  if (outcome.status !== "ok") throw new Error(`login ${outcome.status}`);
  return outcome;
}

describe("login", () => {
  it("signs in and gives a token that identifies the person", async () => {
    const outcome = await signIn();
    expect(outcome.token).toHaveLength(43);
    expect(outcome.user.id).toBe("user-yusuf");
    const auth = await service.authenticate(outcome.token);
    expect(auth?.user.id).toBe("user-yusuf");
  });

  it("ignores case and spaces in the email", async () => {
    const outcome = await service.login(" YUSUF.ALHAMDAN@yearout.test ", password);
    expect(outcome.status).toBe("ok");
  });

  it("refuses a wrong password, an unknown email and an account without a password", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await service.login("yusuf.alhamdan@yearout.test", "Wrong-Guess-12345")).status).toBe(
      "wrong"
    );
    expect((await service.login("nobody@yearout.test", password)).status).toBe("wrong");
    expect((await service.login("layla.najjar@yearout.test", password)).status).toBe("wrong");
    const written = JSON.stringify(warn.mock.calls);
    expect(written).toContain("auth.login.failure");
    expect(written).not.toContain("Wrong-Guess-12345");
  });

  it("tells a blocked person only after the right password", async () => {
    await repos.users.setBlocked("user-yusuf", now, "Block for the login test.");
    expect((await service.login("yusuf.alhamdan@yearout.test", password)).status).toBe("blocked");
    expect((await service.login("yusuf.alhamdan@yearout.test", "Wrong-Guess-12345")).status).toBe(
      "wrong"
    );
  });

  it("tells a person who still has a temporary password", async () => {
    const outcome = await signIn("khaled.mansour@yearout.test");
    expect(outcome.mustChangePassword).toBe(true);
  });
});

describe("sessions", () => {
  it("is set to 30 minutes idle and 8 hours in total", () => {
    expect(SESSION_IDLE_MS).toBe(30 * minute);
    expect(SESSION_ABSOLUTE_MS).toBe(8 * 60 * minute);
  });

  it("ends after 30 minutes without use", async () => {
    const { token } = await signIn();
    later(29);
    expect(await service.authenticate(token)).not.toBeNull();
    later(29 + 31);
    expect(await service.authenticate(token)).toBeNull();
  });

  it("stays open while it is used, until the 8 hour limit", async () => {
    const { token } = await signIn();
    for (let minutes = 20; minutes <= 460; minutes += 20) {
      later(minutes);
      expect(await service.authenticate(token)).not.toBeNull();
    }
    later(490);
    expect(await service.authenticate(token)).toBeNull();
  });

  it("ends when the person signs out", async () => {
    const { token } = await signIn();
    await service.logout(token);
    expect(await service.authenticate(token)).toBeNull();
  });

  it("ends when the person is blocked", async () => {
    const { token } = await signIn();
    await repos.users.setBlocked("user-yusuf", now, "Block for the session test.");
    expect(await service.authenticate(token)).toBeNull();
  });

  it("refuses broken tokens", async () => {
    for (const value of [undefined, "", "short", "x".repeat(200)]) {
      expect(await service.authenticate(value)).toBeNull();
    }
  });

  it("keeps only a hash, so the token itself finds nothing in the database", async () => {
    const { token } = await signIn();
    expect(await repos.sessions.findActive(token, now)).toBeNull();
  });
});

describe("changing the password", () => {
  async function authenticated(email = "yusuf.alhamdan@yearout.test") {
    const { token } = await signIn(email);
    const auth = await service.authenticate(token);
    if (!auth) throw new Error("not signed in");
    return { auth, token };
  }

  it("needs the right current password", async () => {
    const { auth } = await authenticated();
    const result = await service.changePassword(auth, "Wrong-Guess-12345", newPassword);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.currentPassword).toBeDefined();
  });

  it("refuses a weak or unchanged password", async () => {
    const { auth } = await authenticated();
    const weak = await service.changePassword(auth, password, "short");
    expect(weak.ok).toBe(false);
    if (!weak.ok) expect(weak.fieldErrors?.newPassword).toBeDefined();
    const same = await service.changePassword(auth, password, password);
    expect(same.ok).toBe(false);
  });

  it("changes the password, ends the other sessions and keeps this one", async () => {
    const first = await signIn();
    const second = await signIn();
    const auth = await service.authenticate(second.token);
    if (!auth) throw new Error("not signed in");

    const result = await service.changePassword(auth, password, newPassword);
    expect(result.ok).toBe(true);

    expect(await service.authenticate(first.token)).toBeNull();
    expect(await service.authenticate(second.token)).not.toBeNull();
    expect((await service.login("yusuf.alhamdan@yearout.test", password)).status).toBe("wrong");
    expect((await service.login("yusuf.alhamdan@yearout.test", newPassword)).status).toBe("ok");
  });

  it("clears the temporary password flag", async () => {
    const { auth, token } = await authenticated("khaled.mansour@yearout.test");
    expect(auth.user.mustChangePassword).toBe(true);
    const result = await service.changePassword(auth, password, newPassword);
    expect(result.ok).toBe(true);
    const again = await service.authenticate(token);
    expect(again?.user.mustChangePassword).toBe(false);
  });
});

describe("stored hashes", () => {
  it("upgrades an older hash after a successful sign in", async () => {
    const upgrading = new AuthService(repos, {
      clock: () => now,
      hashParams: { N: 2048, r: 8, p: 1 },
    });
    expect((await upgrading.login("yusuf.alhamdan@yearout.test", password)).status).toBe("ok");
    const credentials = await repos.users.findCredentialsById("user-yusuf");
    expect(credentials?.passwordHash?.startsWith("scrypt$2048$")).toBe(true);
    expect((await upgrading.login("yusuf.alhamdan@yearout.test", password)).status).toBe("ok");
  });
});

describe("failures of the data layer", () => {
  it("answers with a safe state when the database is down", async () => {
    repos.users.findCredentialsByEmail = async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:55432");
    };
    const outcome = await service.login("yusuf.alhamdan@yearout.test", password);
    expect(outcome.status).toBe("unavailable");
  });
});