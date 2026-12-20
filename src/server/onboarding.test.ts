import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "../domain/entities";
import { createMemoryRepositories } from "../lib/repositories/memory";
import type { Repositories } from "../lib/repositories/types";
import { AuthService } from "./auth-service";
import { DirectoryService } from "./directory-service";
import { createSeed } from "./seed";

const fast = { N: 1024, r: 8, p: 1 };
const salma: Actor = { id: "user-salma", role: "coordinator" };
const newPassword = "Green-Hill-Window-2027";
const newPerson = { name: "Hassan Al-Qadi", email: "hassan.qadi@yearout.test", role: "student" };

let repos: Repositories;
let directory: DirectoryService;
let auth: AuthService;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  repos = createMemoryRepositories(createSeed());
  directory = new DirectoryService(repos, undefined, fast);
  auth = new AuthService(repos, { hashParams: fast });
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function createPerson(input = newPerson) {
  const created = await directory.createUser(salma, input);
  if (!created.ok) throw new Error(created.message);
  return created.value;
}

describe("a new person", () => {
  it("signs in with the temporary password once and must replace it", async () => {
    const created = await createPerson();
    const temporary = created.temporaryPassword;
    expect(temporary).toMatch(/^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);

    const first = await auth.login("hassan.qadi@yearout.test", temporary);
    if (first.status !== "ok") throw new Error(`login ${first.status}`);
    expect(first.mustChangePassword).toBe(true);

    const session = await auth.authenticate(first.token);
    if (!session) throw new Error("not signed in");
    const changed = await auth.changePassword(session, temporary, newPassword);
    expect(changed.ok).toBe(true);

    expect((await auth.login("hassan.qadi@yearout.test", temporary)).status).toBe("wrong");
    const again = await auth.login("hassan.qadi@yearout.test", newPassword);
    expect(again.status).toBe("ok");
    if (again.status === "ok") expect(again.mustChangePassword).toBe(false);
  });

  it("never has the temporary password stored as text", async () => {
    const created = await createPerson();
    const credentials = await repos.users.findCredentialsByEmail("hassan.qadi@yearout.test");
    expect(credentials?.passwordHash).not.toContain(created.temporaryPassword);
    expect(credentials?.passwordHash?.startsWith("scrypt$")).toBe(true);
  });

  it("two new people never get the same temporary password", async () => {
    const first = await createPerson();
    const second = await createPerson({
      name: "Sami Al-Daher",
      email: "sami.daher@yearout.test",
      role: "student",
    });
    expect(first.temporaryPassword).not.toBe(second.temporaryPassword);
  });
});