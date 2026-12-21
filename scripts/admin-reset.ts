import { config } from "dotenv";
import { z } from "zod";
import { closeDb } from "../src/lib/db/client";
import { readEnv } from "../src/lib/env";
import { createPgRepositories } from "../src/lib/repositories";
import { generateTemporaryPassword, hashPassword } from "../src/server/password";
import { readArgs } from "./args";
import { ask } from "./ask";
import { describeError } from "./describe-error";

config({ path: ".env.local" });

const inputSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
});

async function main(): Promise<number> {
  readEnv();
  const args = readArgs(process.argv.slice(2));
  const email = args.email || (await ask("Email address of the administrator: "));

  const parsed = inputSchema.safeParse({ email });
  if (!parsed.success) {
    console.error("The email is not valid. Nothing was changed.");
    return 1;
  }

  const repos = createPgRepositories();
  const credentials = await repos.users.findCredentialsByEmail(parsed.data.email);
  if (!credentials || credentials.user.role !== "admin") {
    console.error("No administrator has this email.");
    return 1;
  }

  const temporaryPassword = generateTemporaryPassword();
  const now = new Date();
  await repos.users.setPassword(
    credentials.user.id,
    await hashPassword(temporaryPassword),
    true,
    now
  );
  const ended = await repos.sessions.revokeAllForUser(credentials.user.id, now);

  await repos.audit.record({
    occurredAt: now,
    level: "warn",
    event: "auth.password.reset",
    security: false,
    actorId: null,
    data: { userId: credentials.user.id, source: "command line", endedSessions: ended },
  });

  console.log("");
  console.log("The administrator password was reset. All their sessions were ended.");
  console.log(`  Email:              ${credentials.user.email}`);
  console.log(`  Temporary password: ${temporaryPassword}`);
  console.log("");
  console.log("This password is shown only once. Sign in and choose a new password.");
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