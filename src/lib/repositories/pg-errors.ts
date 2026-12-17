type PgErrorShape = {
  code?: unknown;
  constraint_name?: unknown;
  constraint?: unknown;
};

function findPgError(error: unknown): PgErrorShape | null {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && typeof current === "object" && current !== null; depth += 1) {
    if ("code" in current) return current as PgErrorShape;
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const pgError = findPgError(error);
  if (!pgError || pgError.code !== "23505") return false;
  return pgError.constraint_name === constraint || pgError.constraint === constraint;
}