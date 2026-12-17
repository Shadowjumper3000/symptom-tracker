"use server";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { registerUser, verifyLogin } from "@/lib/auth";
import { clientIp } from "@/lib/clientip";
import { normalizeEmail } from "@/lib/password";
import { rateLimit } from "@/lib/ratelimit";
import { createSession, destroySession } from "@/lib/session";

export type FormState = { error?: string } | undefined;
const str = (f: FormData, k: string) => { const v = f.get(k); return typeof v === "string" ? v : ""; };
const tooMany = (s: number): FormState => ({ error: `Too many attempts. Try again in ${s} seconds.` });

// Server Actions are POST-only and Next.js rejects cross-origin Origin headers, on top of SameSite=Lax cookies.
export async function login(_: FormState, f: FormData): Promise<FormState> {
  const ip = await clientIp();
  const email = normalizeEmail(str(f, "email")).slice(0, 254);
  const wait = rateLimit(`login:ip:${ip}`, 20, 15 * 60_000) || rateLimit(`login:acct:${email}`, 5, 15 * 60_000);
  if (wait) return tooMany(wait);
  const r = await verifyLogin(await getDb(), email, str(f, "password"));
  if (!r.ok) return { error: r.error };
  await createSession(r.userId);
  redirect("/");
}

export async function register(_: FormState, f: FormData): Promise<FormState> {
  const wait = rateLimit(`register:ip:${await clientIp()}`, 10, 60 * 60_000);
  if (wait) return tooMany(wait);
  const r = await registerUser(await getDb(), str(f, "email"), str(f, "password"), process.env.ALLOW_REGISTRATION === "true");
  if (!r.ok) return { error: r.error };
  await createSession(r.userId);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
