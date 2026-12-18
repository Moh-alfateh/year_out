import { config } from "dotenv";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { describeError } from "./describe-error";

config({ path: ".env.local" });

const MIGRATIONS_DIR = join(process.cwd(), "db", "migrations");

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is missing");
    process.exit(1);
  }

  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `;
    const rows = await sql`SELECT name FROM schema_migrations`;
    const applied = new Set(rows.map((row) => row.name as string));

    const files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => /^\d{3}_.+\.sql$/.test(file))
      .sort();

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`skip   ${file}`);
        continue;
      }
      const content = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
      await sql.begin(async (tx) => {
        await tx.unsafe(content);
        await tx`INSERT INTO schema_migrations (name) VALUES (${file})`;
      });
      console.log(`apply  ${file}`);
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error("Migration failed:", describeError(error));
  process.exit(1);
});