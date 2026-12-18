import { config } from "dotenv";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { describeError } from "./describe-error";

config({ path: ".env.local" });

async function main() {
  const url = process.env.DATABASE_URL;
  const file = process.argv[2];
  if (!url || !file) {
    console.error("Usage: npm run db:query -- db/queries/hours.sql");
    process.exit(1);
  }

  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const rows = await sql.unsafe(readFileSync(file, "utf8"));
    console.table(rows);
  } catch (error) {
    console.error("Database refused it:", describeError(error));
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

main();