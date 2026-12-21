import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { readEnv } from "../src/lib/env";
import { generateTemporaryPassword, hashPassword } from "../src/server/password";
import { describeError } from "./describe-error";

config({ path: ".env.local" });

const DEMO_USER_IDS = new Set([
  "user-yusuf",
  "user-layla",
  "user-khaled",
  "user-rana",
  "user-salma",
  "user-admin",
]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

async function main(): Promise<number> {
  const env = readEnv();
  const host = new URL(env.DATABASE_URL).hostname;
  if (process.env.NODE_ENV === "production" || !LOCAL_HOSTS.has(host)) {
    console.error("Demo data can only be loaded into a database on this computer.");
    return 1;
  }

  const sql = postgres(env.DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    const existing = await sql<{ id: string }[]>`SELECT id FROM users`;
    if (existing.some((row) => !DEMO_USER_IDS.has(row.id))) {
      console.error(
        "This database holds real accounts. Demo data would erase them, so nothing was done."
      );
      return 1;
    }

    await sql.unsafe(readFileSync(join(process.cwd(), "db", "seed-demo.sql"), "utf8"));

    const people = await sql<{ id: string; email: string; role: string }[]>`
      SELECT id, email, role FROM users ORDER BY role, email
    `;
    const shown: Array<{ email: string; role: string; password: string }> = [];
    for (const person of people) {
      const password = generateTemporaryPassword();
      await sql`
        UPDATE users
        SET password_hash = ${await hashPassword(password)},
            must_change_password = false,
            password_changed_at = now()
        WHERE id = ${person.id}
      `;
      shown.push({ email: person.email, role: person.role, password });
    }

    console.log("Demo data loaded. These random passwords are shown only once:");
    console.table(shown);
    return 0;
  } finally {
    await sql.end();
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error("Demo seed failed:", describeError(error));
    process.exitCode = 1;
  });