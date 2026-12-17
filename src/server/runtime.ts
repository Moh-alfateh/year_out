import { createPgRepositories } from "../lib/repositories";
import { PlacementService } from "./service";

const holder = globalThis as unknown as { yearOutService?: PlacementService };

export function getService(): PlacementService {
  holder.yearOutService ??= new PlacementService(createPgRepositories());
  return holder.yearOutService;
}