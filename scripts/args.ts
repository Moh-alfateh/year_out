export function readArgs(argv: string[]): Record<string, string> {
  const values: Record<string, string> = {};
  let key: string | null = null;
  for (const token of argv) {
    if (token.startsWith("--")) {
      key = token.slice(2);
      values[key] = "";
    } else if (key) {
      values[key] = values[key] ? `${values[key]} ${token}` : token;
    }
  }
  return values;
}