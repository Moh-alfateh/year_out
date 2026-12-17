import { getDb } from "../db/client";
import { createPlacementRepository } from "./placements";
import type { Repositories } from "./types";
import { createUserRepository } from "./users";
import { createWeekRepository } from "./weeks";

export type { Repositories } from "./types";

export function createPgRepositories(): Repositories {
  const db = getDb();
  return {
    users: createUserRepository(db),
    placements: createPlacementRepository(db),
    weeks: createWeekRepository(db),
  };
}