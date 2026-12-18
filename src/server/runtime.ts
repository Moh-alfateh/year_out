import { setLogSink } from "../lib/logger";
import { createPgRepositories } from "../lib/repositories";
import { createAuditSink } from "./audit-sink";
import { PlacementService } from "./service";

const holder = globalThis as unknown as { yearOutService?: PlacementService };

export function getService(): PlacementService {
  if (!holder.yearOutService) {
    const repos = createPgRepositories();
    setLogSink(createAuditSink(repos.audit));
    holder.yearOutService = new PlacementService(repos);
  }
  return holder.yearOutService;
}