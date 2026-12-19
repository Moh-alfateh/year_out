export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

const COMMON_PASSWORDS: ReadonlySet<string> = new Set([
  "password1234",
  "password12345",
  "123456789012",
  "1234567890123",
  "qwertyuiopas",
  "qwerty123456",
  "letmein12345",
  "welcome12345",
  "adminadmin12",
  "iloveyou1234",
  "changeme1234",
  "abcdefghijkl",
]);

export type PasswordContext = { email?: string; name?: string };

export function checkPasswordPolicy(password: string, context: PasswordContext = {}): string[] {
  const problems: string[] = [];

  if (password.length < PASSWORD_MIN_LENGTH) {
    problems.push(`Use at least ${PASSWORD_MIN_LENGTH} characters.`);
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    problems.push(`Use at most ${PASSWORD_MAX_LENGTH} characters.`);
  }

  const lower = password.toLowerCase();
  const compact = lower.replace(/[^a-z0-9]/g, "");
  if (COMMON_PASSWORDS.has(compact)) {
    problems.push("This password is too common.");
  }
  if (password.length > 0 && /^(.)\1+$/.test(password)) {
    problems.push("Do not repeat one character.");
  }

  const emailName = context.email?.split("@")[0]?.toLowerCase() ?? "";
  if (emailName.length >= 4 && lower.includes(emailName)) {
    problems.push("Do not use the first part of your email in the password.");
  }

  const nameParts = (context.name ?? "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((part) => part.length >= 4);
  if (nameParts.some((part) => lower.includes(part))) {
    problems.push("Do not use your name in the password.");
  }

  return problems;
}