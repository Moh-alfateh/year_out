import { setLogSink } from "../lib/logger";
import { createPgRepositories } from "../lib/repositories";
import { AdminService } from "./admin-service";
import { createAuditSink } from "./audit-sink";
import { DirectoryService } from "./directory-service";
import { PlacementService } from "./service";

type Runtime = {
  service: PlacementService;
  admin: AdminService;
  directory: DirectoryService;
};

const holder = globalThis as unknown as { yearOutRuntime?: Runtime };

function runtime(): Runtime {
  if (!holder.yearOutRuntime) {
    const repos = createPgRepositories();
    setLogSink(createAuditSink(repos.audit));
    holder.yearOutRuntime = {
      service: new PlacementService(repos),
      admin: new AdminService(repos),
      directory: new DirectoryService(repos),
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

export function getDirectoryService(): DirectoryService {
  return runtime().directory;
}