import { z } from "zod";

const envSchema = z.object({
  SESSION_SECRET: z.string().min(32),
  DEMO_PASSWORD: z.string().min(12),
});

export function readEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const names = Object.keys(z.flattenError(parsed.error).fieldErrors).join(", ");
    throw new Error(`Invalid or missing environment values: ${names}`);
  }
  return parsed.data;
}