import { describe, expect, it } from "vitest";
import { createMemoryRepositories } from "../lib/repositories/memory";
import type { AuditInput, AuditRepository } from "../lib/repositories/types";
import { actorIdOf, createAuditSink } from "./audit-sink";
import { createSeed } from "./seed";

function input(overrides: Partial<AuditInput> = {}): AuditInput {
  return {
    occurredAt: new Date("2026-12-17T10:00:00Z"),
    level: "info",
    event: "week.submitted",
    security: false,
    actorId: "user-yusuf",
    data: {},
    ...overrides,
  };
}

describe("audit repository", () => {
  it("lists the newest event first and counts all of them", async () => {
    const { audit } = createMemoryRepositories(createSeed());
    await audit.record(input({ occurredAt: new Date("2026-12-17T09:00:00Z"), event: "auth.login.success" }));
    await audit.record(input({ occurredAt: new Date("2026-12-17T11:00:00Z"), event: "week.confirmed" }));

    const page = await audit.list({ securityOnly: false, limit: 10, offset: 0 });
    expect(page.total).toBe(2);
    expect(page.rows.map((row) => row.event)).toEqual(["week.confirmed", "auth.login.success"]);
    expect(page.rows[0].actorName).toBe("Yusuf Al-Hamdan");
  });

  it("can show only the security events", async () => {
    const { audit } = createMemoryRepositories(createSeed());
    await audit.record(input());
    await audit.record(input({ event: "auth.login.failure", security: true, actorId: null }));

    const page = await audit.list({ securityOnly: true, limit: 10, offset: 0 });
    expect(page.total).toBe(1);
    expect(page.rows[0].event).toBe("auth.login.failure");
  });

  it("gives one page at a time", async () => {
    const { audit } = createMemoryRepositories(createSeed());
    for (let minute = 0; minute < 5; minute += 1) {
      await audit.record(
        input({ occurredAt: new Date(Date.UTC(2026, 11, 17, 10, minute)), event: `event.${minute}` })
      );
    }
    const page = await audit.list({ securityOnly: false, limit: 2, offset: 2 });
    expect(page.total).toBe(5);
    expect(page.rows.map((row) => row.event)).toEqual(["event.2", "event.1"]);
  });
});

describe("audit sink", () => {
  it("takes the first known id as the actor", () => {
    expect(actorIdOf({ studentId: "user-yusuf", note: "x" })).toBe("user-yusuf");
    expect(actorIdOf({ actorId: "user-khaled", studentId: "user-yusuf" })).toBe("user-khaled");
    expect(actorIdOf({ email: "nobody@yearout.test" })).toBeNull();
  });

  it("stores a log entry in the repository", async () => {
    const repos = createMemoryRepositories(createSeed());
    const sink = createAuditSink(repos.audit);
    await sink({
      time: "2026-12-17T10:00:00.000Z",
      level: "warn",
      event: "auth.login.failure",
      security: true,
      data: { email: "nobody@yearout.test" },
    });
    const page = await repos.audit.list({ securityOnly: true, limit: 10, offset: 0 });
    expect(page.total).toBe(1);
    expect(page.rows[0].data).toEqual({ email: "nobody@yearout.test" });
  });

  it("stores the event without an actor when the actor is unknown", async () => {
    const calls: Array<string | null> = [];
    const flaky: AuditRepository = {
      async record(item) {
        calls.push(item.actorId);
        if (item.actorId === "user-ghost") throw new Error("foreign key");
      },
      async list() {
        return { rows: [], total: 0 };
      },
    };
    await createAuditSink(flaky)({
      time: "2026-12-17T10:00:00.000Z",
      level: "warn",
      event: "access.denied",
      security: true,
      data: { actorId: "user-ghost" },
    });
    expect(calls).toEqual(["user-ghost", null]);
  });
});
