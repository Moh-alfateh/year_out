import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { describeError } from "./describe-error";

config({ path: ".env.local" });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is missing");
    process.exit(1);
  }

  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const content = readFileSync(join(process.cwd(), "db", "seed.sql"), "utf8");
    await sql.unsafe(content);
    const [counts] = await sql`
      SELECT
        (SELECT count(*) FROM users)::int AS users,
        (SELECT count(*) FROM placements)::int AS placements,
        (SELECT count(*) FROM week_logs)::int AS week_logs
    `;
    console.log("Seed done:", counts);
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error("Seed failed:", describeError(error));
  process.exit(1);
});