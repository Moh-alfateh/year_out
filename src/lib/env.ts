import { z } from "zod";

const appSchema = z.object({
  DATABASE_URL: z
    .string()
    .refine(
      (value) => /^postgres(ql)?:\/\//.test(value),
      "DATABASE_URL must start with postgresql://"
    ),
});

type Source = Record<string, string | undefined>;

export function readEnv(source: Source = process.env) {
  const parsed = appSchema.safeParse(source);
  if (!parsed.success) {
    const names = Object.keys(z.flattenError(parsed.error).fieldErrors).join(", ");
    throw new Error(`Invalid or missing environment values: ${names}`);
  }
  return parsed.data;
}