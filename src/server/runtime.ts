import { createSeed } from "./seed";
import { MemoryStore } from "./store";

const holder = globalThis as unknown as { yearOutStore?: MemoryStore };

export function getStore(): MemoryStore {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The in-memory store cannot run in production.");
  }
  holder.yearOutStore ??= new MemoryStore(createSeed());
  return holder.yearOutStore;
}