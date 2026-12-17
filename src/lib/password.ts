import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";

export const emailSchema = z.string().max(254).transform(normalizeEmail).pipe(z.string().email());
export const passwordSchema = z.string().min(12, "At least 12 characters").max(128);

/** Normalise once, idempotently, before uniqueness check and login. */
export function normalizeEmail(s: string) { return s.normalize("NFKC").trim().toLowerCase(); }

export const hashPassword = (pw: string) => hash(pw); // argon2id defaults
let dummy: Promise<string> | undefined;
/** Verify; unknown users still cost one hash so timing does not reveal accounts. */
export async function checkPassword(stored: string | undefined, pw: string) {
  if (!stored) { dummy ??= hash("dummy-password-for-timing"); await verify(await dummy, pw).catch(() => false); return false; }
  return verify(stored, pw).catch(() => false);
}
