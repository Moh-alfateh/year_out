import { describe, expect, it } from "vitest";
import { createMemoryRepositories } from "../lib/repositories/memory";
import { createSeed } from "./seed";
import { PlacementService } from "./service";

describe("health check", () => {
  it("says healthy when the database answers", async () => {
    const service = new PlacementService(createMemoryRepositories(createSeed()));
    expect(await service.health()).toBe(true);
  });

  it("says not healthy when the database fails, without throwing", async () => {
    const repos = createMemoryRepositories(createSeed());
    repos.users.findById = async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:55432");
    };
    expect(await new PlacementService(repos).health()).toBe(false);
  });
});