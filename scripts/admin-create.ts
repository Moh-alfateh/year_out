import { config } from "dotenv";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { closeDb } from "../src/lib/db/client";
import { readEnv } from "../src/lib/env";
import { createPgRepositories } from "../src/lib/repositories";
import { generateTemporaryPassword, hashPassword } from "../src/server/password";
import { readArgs } from "./args";
import { describeError } from "./describe-error";

config({ path: ".env.local" });

const inputSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  name: z.string().trim().min(2).max(120),
});

async function main(): Promise<number> {
  readEnv();
  const args = readArgs(process.argv.slice(2));
  const parsed = inputSchema.safeParse({ email: args.email, name: args.name });
    if (!parsed.success) {
    console.error('Usage: npm run admin:create -- --email you@example.com --name "Your Name"');
    console.error("Put a space before each option and between an option and its value.");
    return 1;
  }

  const repos = createPgRepositories();
  const people = await repos.users.listAll();
  if (people.some((person) => person.role === "admin")) {
    console.error(
      "An administrator already exists. Use admin:reset to give that person a new temporary password."
    );
    return 1;
  }

  const temporaryPassword = generateTemporaryPassword();
  const created = await repos.users.create({
    id: `user-${randomUUID().slice(0, 8)}`,
    name: parsed.data.name.replace(/\s+/g, " "),
    email: parsed.data.email,
    role: "admin",
    passwordHash: await hashPassword(temporaryPassword),
    mustChangePassword: true,
  });
  if (!created.ok) {
    console.error("This email is already used.");
    return 1;
  }

  await repos.audit.record({
    occurredAt: new Date(),
    level: "info",
    event: "user.created",
    security: false,
    actorId: null,
    data: { userId: created.user.id, role: "admin", source: "command line" },
  });

  console.log("");
  console.log("Administrator created.");
  console.log(`  Email:              ${created.user.email}`);
  console.log(`  Temporary password: ${temporaryPassword}`);
  console.log("");
  console.log("This password is shown only once. Sign in now and choose your own password.");
  console.log("Then clear this window (type: cls) so the password does not stay on the screen.");
  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error("Failed:", describeError(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });