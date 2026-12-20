import { getDb } from "../db/client";
import { createAuditRepository } from "./audit";
import { createEmployerRepository } from "./employers";
import { createPlacementRepository } from "./placements";
import { createSessionRepository } from "./sessions";
import type { Repositories } from "./types";
import { createUserRepository } from "./users";
import { createWeekRepository } from "./weeks";

export type { Repositories } from "./types";

export function createPgRepositories(): Repositories {
  const db = getDb();
  return {
    users: createUserRepository(db),
    sessions: createSessionRepository(db),
    employers: createEmployerRepository(db),
    placements: createPlacementRepository(db),
    weeks: createWeekRepository(db),
    audit: createAuditRepository(db),
  };
}