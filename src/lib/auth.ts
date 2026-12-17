import { eq, sql } from "drizzle-orm";
import { schema, type Db } from "@/db";
import { checkPassword, emailSchema, hashPassword, passwordSchema } from "./password";

export type Result = { ok: true; userId: string } | { ok: false; error: string };

export async function registerUser(db: Db, rawEmail: unknown, rawPw: unknown, allowRegistration: boolean): Promise<Result> {
  const email = emailSchema.safeParse(rawEmail);
  const pw = passwordSchema.safeParse(rawPw);
  if (!email.success) return { ok: false, error: "Enter a valid email address." };
  if (!pw.success) return { ok: false, error: pw.error.issues[0].message + " (max 128)." };
  const passwordHash = await hashPassword(pw.data);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(1)`); // serialise first-user check
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.users);
    if (n > 0 && !allowRegistration) return { ok: false, error: "Registration is closed." } as const;
    const [row] = await tx.insert(schema.users).values({ email: email.data, passwordHash }).onConflictDoNothing().returning({ id: schema.users.id });
    // Same message as other failures: do not reveal which emails exist.
    return row ? ({ ok: true, userId: row.id } as const) : ({ ok: false, error: "Registration failed." } as const);
  });
}

export async function verifyLogin(db: Db, rawEmail: unknown, rawPw: unknown): Promise<Result> {
  const bad = { ok: false, error: "Wrong email or password." } as const;
  const email = emailSchema.safeParse(rawEmail);
  if (!email.success || typeof rawPw !== "string" || rawPw.length > 128) return bad;
  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email.data));
  const ok = await checkPassword(u?.passwordHash, rawPw);
  return ok && u ? { ok: true, userId: u.id } : bad;
}
