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

function matches(error: unknown, code: string, constraint: string): boolean {
  const pgError = findPgError(error);
  if (!pgError || pgError.code !== code) return false;
  return pgError.constraint_name === constraint || pgError.constraint === constraint;
}

export function isUniqueViolation(error: unknown, constraint: string): boolean {
  return matches(error, "23505", constraint);
}

export function isCheckViolation(error: unknown, constraint: string): boolean {
  return matches(error, "23514", constraint);
}