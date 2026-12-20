import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { checkPasswordPolicy } from "../src/domain/password-policy";
import { readSeedEnv } from "../src/lib/env";
import { hashPassword } from "../src/server/password";
import { describeError } from "./describe-error";

config({ path: ".env.local" });

async function main() {
  const env = readSeedEnv();

  const problems = checkPasswordPolicy(env.DEMO_PASSWORD);
  if (problems.length > 0) {
    console.error("DEMO_PASSWORD is not strong enough:", problems.join(" "));
    process.exit(1);
  }

  const sql = postgres(env.DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    const content = readFileSync(join(process.cwd(), "db", "seed.sql"), "utf8");
    await sql.unsafe(content);

    const people = await sql<{ id: string }[]>`SELECT id FROM users ORDER BY id`;
    for (const person of people) {
      const hash = await hashPassword(env.DEMO_PASSWORD);
      await sql`
        UPDATE users
        SET password_hash = ${hash},
            must_change_password = false,
            password_changed_at = now()
        WHERE id = ${person.id}
      `;
    }

    const [counts] = await sql`
      SELECT
        (SELECT count(*) FROM users)::int AS users,
        (SELECT count(*) FROM placements)::int AS placements,
        (SELECT count(*) FROM week_logs)::int AS week_logs
    `;
    console.log("Seed done:", { ...counts, passwords_set: people.length });
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error("Seed failed:", describeError(error));
  process.exit(1);
});