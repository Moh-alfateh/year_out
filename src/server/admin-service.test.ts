import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "../domain/entities";
import type { ErrorCode, Result } from "../domain/result";
import { setLogSink } from "../lib/logger";
import { createMemoryRepositories } from "../lib/repositories/memory";
import type { Repositories } from "../lib/repositories/types";
import { AdminService } from "./admin-service";
import { createAuditSink } from "./audit-sink";
import { createSeed } from "./seed";

const admin: Actor = { id: "user-admin", role: "admin" };
const yusuf: Actor = { id: "user-yusuf", role: "student" };
const khaled: Actor = { id: "user-khaled", role: "supervisor" };
const salma: Actor = { id: "user-salma", role: "coordinator" };

let repos: Repositories;
let service: AdminService;

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  repos = createMemoryRepositories(createSeed());
  setLogSink(createAuditSink(repos.audit));
  service = new AdminService(repos, () => new Date("2026-12-18T10:00:00Z"));
});

afterEach(() => {
  setLogSink(null);
  vi.restoreAllMocks();
});

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`);
  return result.value;
}

function codeOf<T>(result: Result<T>): ErrorCode | "ok" {
  return result.ok ? "ok" : result.code;
}

async function addEvents(count: number, security: boolean) {
  for (let index = 0; index < count; index += 1) {
    await repos.audit.record({
      occurredAt: new Date(Date.UTC(2026, 11, 18, 9, index)),
      level: "info",
      event: `event.${index}`,
      security,
      actorId: null,
      data: {},
    });
  }
}

describe("events", () => {
  it("gives the events one page at a time", async () => {
    await addEvents(25, false);
    const first = unwrap(await service.listAuditEvents(admin, "all", 1));
    expect(first.rows[0].event).toBe("event.24");
    expect(first.pageCount).toBe(3);

    const last = unwrap(await service.listAuditEvents(admin, "all", 3));
    expect(last.rows).toHaveLength(5);

    const beyond = unwrap(await service.listAuditEvents(admin, "all", 99));
    expect(beyond.page).toBe(3);
  });

  it("can show only the security events", async () => {
    await addEvents(3, false);
    await addEvents(2, true);
    const page = unwrap(await service.listAuditEvents(admin, "security", 1));
    expect(page.total).toBe(2);
  });

  it("keeps events, people and blocking closed to other roles", async () => {
    for (const actor of [yusuf, khaled, salma]) {
      expect(codeOf(await service.listAuditEvents(actor, "all", 1))).toBe("forbidden");
      expect(codeOf(await service.listUsers(actor))).toBe("forbidden");
      expect(
        codeOf(await service.blockUser(actor, "user-layla", "Trying to block someone."))
      ).toBe("forbidden");
    }
  });
});

describe("blocking", () => {
  it("blocks a student with a reason and records who did it", async () => {
    const blocked = unwrap(
      await service.blockUser(admin, "user-yusuf", "Repeated failed logins from one address.")
    );
    expect(blocked.blockedAt).toBe("2026-12-18T10:00:00.000Z");

    const users = unwrap(await service.listUsers(admin));
    expect(users.find((user) => user.id === "user-yusuf")?.blockedReason).toBe(
      "Repeated failed logins from one address."
    );

    await new Promise((resolve) => setTimeout(resolve, 0));
    const events = unwrap(await service.listAuditEvents(admin, "all", 1));
    const entry = events.rows.find((row) => row.event === "user.blocked");
        const adminName = createSeed().users.find((user) => user.id === "user-admin")?.name;
    expect(entry?.actorName).toBe(adminName);
  });

  it("refuses a block without a real reason", async () => {
    const result = await service.blockUser(admin, "user-yusuf", "no");
    expect(codeOf(result)).toBe("invalid_input");
    if (!result.ok) expect(result.fieldErrors?.reason).toBeDefined();
  });

  it("does not block an administrator", async () => {
    const result = await service.blockUser(admin, "user-admin", "Trying to block the admin.");
    expect(codeOf(result)).toBe("forbidden");
  });

  it("does not block the same account twice", async () => {
    unwrap(await service.blockUser(admin, "user-yusuf", "First block for the test."));
    const second = await service.blockUser(admin, "user-yusuf", "Second block for the test.");
    expect(codeOf(second)).toBe("invalid_state");
  });

  it("unblocks an account", async () => {
    unwrap(await service.blockUser(admin, "user-yusuf", "Block for the unblock test."));
    const unblocked = unwrap(await service.unblockUser(admin, "user-yusuf"));
    expect(unblocked.blockedAt).toBeNull();
    expect(codeOf(await service.unblockUser(admin, "user-yusuf"))).toBe("invalid_state");
  });
});

describe("failures of the data layer", () => {
  it("never shows a raw database message", async () => {
    repos.users.listAll = async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:55432 password=hunter2");
    };
    const result = await service.listUsers(admin);
    expect(codeOf(result)).toBe("unavailable");
    if (!result.ok) {
      expect(result.message).not.toContain("ECONNREFUSED");
      expect(result.message).not.toContain("hunter2");
    }
  });
});