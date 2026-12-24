import { logger } from "../lib/logger";

export const SLOW_MS = 750;

type TimedOptions = { thresholdMs?: number; now?: () => number };

export async function timed<T>(
  action: string,
  run: () => Promise<T>,
  options: TimedOptions = {}
): Promise<T> {
  const thresholdMs = options.thresholdMs ?? SLOW_MS;
  const now = options.now ?? (() => performance.now());
  const started = now();
  try {
    return await run();
  } finally {
    const took = Math.round(now() - started);
    if (took >= thresholdMs) {
      logger.warn("app.slow", { action, ms: took });
    }
  }
}