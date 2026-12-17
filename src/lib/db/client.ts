import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

const holder = globalThis as unknown as {
  yearOutSql?: ReturnType<typeof postgres>;
};

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is missing");
  }
  return postgres(url, { max: 10 });
}

export function getDb() {
  holder.yearOutSql ??= createClient();
  return drizzle({ client: holder.yearOutSql });
}

export type Db = ReturnType<typeof getDb>;