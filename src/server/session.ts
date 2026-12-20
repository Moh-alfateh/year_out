export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-yo_session" : "yo_session";

export function sessionCookieOptions(nodeEnv: string | undefined = process.env.NODE_ENV) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: nodeEnv === "production",
    path: "/",
  };
}