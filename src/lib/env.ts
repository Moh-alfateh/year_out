import { z } from "zod";

const appSchema = z.object({
  DATABASE_URL: z
    .string()
    .refine(
      (value) => /^postgres(ql)?:\/\//.test(value),
      "DATABASE_URL must start with postgresql://"
    ),
});

const seedSchema = appSchema.extend({
  DEMO_PASSWORD: z.string().min(12),
});

type Source = Record<string, string | undefined>;

function fail(error: z.ZodError): never {
  const names = Object.keys(z.flattenError(error).fieldErrors).join(", ");
  throw new Error(`Invalid or missing environment values: ${names}`);
}

export function readEnv(source: Source = process.env) {
  const parsed = appSchema.safeParse(source);
  if (!parsed.success) fail(parsed.error);
  return parsed.data;
}

export function readSeedEnv(source: Source = process.env) {
  const parsed = seedSchema.safeParse(source);
  if (!parsed.success) fail(parsed.error);
  return parsed.data;
}