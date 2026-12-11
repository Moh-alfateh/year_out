export type LogEvent =
  | "auth.login.success"
  | "auth.login.failure"
  | "auth.logout"
  | "access.denied"
  | "week.submitted"
  | "week.refused"
  | "week.confirmed"
  | "week.returned"
  | "placement.completed"
  | "app.error";

type Level = "info" | "warn" | "error";
type Fields = Record<string, unknown>;

const SECURITY_EVENTS: ReadonlySet<LogEvent> = new Set([
  "auth.login.failure",
  "access.denied",
]);

const SENSITIVE_KEY =
  /pass(word|wd)?|secret|token|api[-_]?key|authorization|cookie|session|credential|database_url/i;

const MAX_STRING_LENGTH = 300;
const MAX_DEPTH = 4;
const MAX_ARRAY_ITEMS = 20;

function maskUrlCredentials(value: string): string {
  return value.replace(
    /([a-z][a-z0-9+.-]*:\/\/)([^:@/\s]+):([^@/\s]+)@/gi,
    "$1$2:[redacted]@"
  );
}

function clean(value: unknown, depth: number): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "string") {
    const masked = maskUrlCredentials(value);
    return masked.length > MAX_STRING_LENGTH
      ? `${masked.slice(0, MAX_STRING_LENGTH)}...`
      : masked;
  }
  if (value instanceof Error) {
    return { name: value.name, message: clean(value.message, depth + 1) };
  }
  if (depth >= MAX_DEPTH) return "[too deep]";
  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY_ITEMS).map((item) => clean(item, depth + 1));
  }
  if (typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      output[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : clean(item, depth + 1);
    }
    return output;
  }
  return String(value);
}

export function redact(fields: Fields): Fields {
  return clean(fields, 0) as Fields;
}

function write(level: Level, event: LogEvent, fields: Fields = {}): void {
  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    event,
    security: SECURITY_EVENTS.has(event),
    data: redact(fields),
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (event: LogEvent, fields?: Fields) => write("info", event, fields),
  warn: (event: LogEvent, fields?: Fields) => write("warn", event, fields),
  error: (event: LogEvent, fields?: Fields) => write("error", event, fields),
};