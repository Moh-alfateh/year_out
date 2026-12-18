import type { LogEntry } from "../lib/logger";
import type { AuditRepository } from "../lib/repositories/types";

const ACTOR_KEYS = ["actorId", "userId", "studentId", "supervisorId", "coordinatorId"] as const;

export function actorIdOf(data: Record<string, unknown>): string | null {
  for (const key of ACTOR_KEYS) {
    const value = data[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return null;
}

export function createAuditSink(audit: AuditRepository) {
  return async (entry: LogEntry): Promise<void> => {
    const input = {
      occurredAt: new Date(entry.time),
      level: entry.level,
      event: entry.event,
      security: entry.security,
      data: entry.data,
    };
    const actorId = actorIdOf(entry.data);
    try {
      await audit.record({ ...input, actorId });
    } catch (error) {
      if (actorId === null) throw error;
      await audit.record({ ...input, actorId: null });
    }
  };
}