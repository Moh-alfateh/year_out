export function assertFakeAuthAllowed(
  nodeEnv: string | undefined = process.env.NODE_ENV
): void {
  if (nodeEnv === "production") {
    throw new Error("Fake login is for development only and cannot run in production.");
  }
}