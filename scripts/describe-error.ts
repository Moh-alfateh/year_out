export function describeError(error: unknown): string {
  const unreachable =
    "Cannot reach the database. Is Docker Desktop running? Try: npm run db:up";

  if (error instanceof AggregateError && error.errors.length > 0) {
    const first = error.errors[0] as { code?: string };
    if (first.code === "ECONNREFUSED") return unreachable;
    return error.errors.map((item) => (item as Error).message).join("; ");
  }

  const code = (error as { code?: string } | null)?.code;
  if (code === "ECONNREFUSED") return unreachable;
  if (error instanceof Error) return error.message || code || "Unknown error";
  return String(error);
}