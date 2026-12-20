import { randomBytes } from "node:crypto";
import { config } from "dotenv";
import { afterAll, describe, expect, it } from "vitest";
import { closeDb } from "../db/client";
import { createPgRepositories } from "./index";

config({ path: ".env.local" });

const enabled = process.env.RUN_DB_TESTS === "1";
const HOUR = 60 * 60 * 1000;

function newTokenHash(): string {
  return randomBytes(32).toString("hex");
}

describe.runIf(enabled)("PostgreSQL sessions and credentials (seeded database)", () => {
  afterAll(async () => {
    await closeDb();
  });

  it("creates, finds, touches and ends a session", async () => {
    const { sessions } = createPgRepositories();
    const tokenHash = newTokenHash();
    const now = new Date();
    await sessions.create({
      tokenHash,
      userId: "user-yusuf",
      createdAt: now,
      expiresAt: new Date(now.getTime() + HOUR),
    });

    expect((await sessions.findActive(tokenHash, now))?.userId).toBe("user-yusuf");
    expect(await sessions.findActive(tokenHash, new Date(now.getTime() + 2 * HOUR))).toBeNull();

    await sessions.touch(tokenHash, new Date(now.getTime() + 1000));
    await sessions.revoke(tokenHash, now);
    expect(await sessions.findActive(tokenHash, now)).toBeNull();
  });

  it("ends all sessions of a person except the one that is kept", async () => {
    const { sessions } = createPgRepositories();
    const keep = newTokenHash();
    const drop = newTokenHash();
    const now = new Date();
    for (const tokenHash of [keep, drop]) {
      await sessions.create({
        tokenHash,
        userId: "user-yusuf",
        createdAt: now,
        expiresAt: new Date(now.getTime() + HOUR),
      });
    }

    const ended = await sessions.revokeAllForUser("user-yusuf", now, keep);
    expect(ended).toBeGreaterThanOrEqual(1);
    expect(await sessions.findActive(keep, now)).not.toBeNull();
    expect(await sessions.findActive(drop, now)).toBeNull();
    await sessions.revoke(keep, now);
  });

  it("reads and writes a password hash", async () => {
    const { users } = createPgRepositories();
    const before = await users.findCredentialsByEmail("yusuf.alhamdan@yearout.test");
    expect(before?.user.id).toBe("user-yusuf");

    const stored = `scrypt$1024$8$1$${"A".repeat(22)}$${"A".repeat(86)}`;
    expect(await users.setPassword("user-yusuf", stored, true, new Date())).toBe(true);

    const after = await users.findCredentialsById("user-yusuf");
    expect(after?.mustChangePassword).toBe(true);
    expect(after?.passwordHash).toBe(stored);
  });
});