import { setLogSink } from "../lib/logger";
import { createPgRepositories } from "../lib/repositories";
import { AdminService } from "./admin-service";
import { createAuditSink } from "./audit-sink";
import { PlacementService } from "./service";

type Runtime = { service: PlacementService; admin: AdminService };

const holder = globalThis as unknown as { yearOutRuntime?: Runtime };

function runtime(): Runtime {
  if (!holder.yearOutRuntime) {
    const repos = createPgRepositories();
    setLogSink(createAuditSink(repos.audit));
    holder.yearOutRuntime = {
      service: new PlacementService(repos),
      admin: new AdminService(repos),
    };
  }
  return holder.yearOutRuntime;
}

export function getService(): PlacementService {
  return runtime().service;
}

export function getAdminService(): AdminService {
  return runtime().admin;
}