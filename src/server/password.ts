import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import type { ScryptOptions } from "node:crypto";

export type ScryptParams = { N: number; r: number; p: number };

export const DEFAULT_PARAMS: ScryptParams = { N: 32768, r: 8, p: 3 };

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const MAX_MEMORY = 128 * 1024 * 1024;

function derive(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const options: ScryptOptions = {
      N: params.N,
      r: params.r,
      p: params.p,
      maxmem: MAX_MEMORY,
    };
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

type Parsed = { params: ScryptParams; salt: Buffer; hash: Buffer };

function parse(stored: string): Parsed | null {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return null;
  if (N < 1024 || N > 65536 || (N & (N - 1)) !== 0) return null;
  if (r < 1 || r > 8 || p < 1 || p > 8) return null;

  const salt = Buffer.from(parts[4], "base64url");
  const hash = Buffer.from(parts[5], "base64url");
  if (salt.length < 8 || hash.length !== KEY_LENGTH) return null;

  return { params: { N, r, p }, salt, hash };
}

export async function hashPassword(
  password: string,
  params: ScryptParams = DEFAULT_PARAMS
): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(password, salt, params);
  return [
    "scrypt",
    params.N,
    params.r,
    params.p,
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parse(stored);
  if (!parsed) return false;
  try {
    const key = await derive(password, parsed.salt, parsed.params);
    return timingSafeEqual(key, parsed.hash);
  } catch {
    return false;
  }
}

export function needsRehash(stored: string): boolean {
  const parsed = parse(stored);
  if (!parsed) return true;
  return (
    parsed.params.N < DEFAULT_PARAMS.N ||
    parsed.params.r < DEFAULT_PARAMS.r ||
    parsed.params.p < DEFAULT_PARAMS.p
  );
}

let dummyHash: Promise<string> | null = null;

export async function spendTimeLikeAVerify(password: string): Promise<void> {
  dummyHash ??= hashPassword("this-is-only-for-equal-timing");
  await verifyPassword(password, await dummyHash);

}
const TEMPORARY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateTemporaryPassword(): string {
  const groups: string[] = [];
  for (let group = 0; group < 4; group += 1) {
    let part = "";
    for (let index = 0; index < 4; index += 1) {
      part += TEMPORARY_ALPHABET[randomInt(TEMPORARY_ALPHABET.length)];
    }
    groups.push(part);
  }
  return groups.join("-");
}