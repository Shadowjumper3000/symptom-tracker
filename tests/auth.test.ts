import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Db } from "@/db";
import { registerUser, verifyLogin } from "@/lib/auth";
import { normalizeEmail } from "@/lib/password";

let db: Db;
beforeAll(async () => {
  const pg = drizzle(new PGlite(), { schema });
  await migrate(pg, { migrationsFolder: "drizzle" });
  db = pg as unknown as Db;
});
const PW = "correct horse battery";

describe("auth", () => {
  it("registers the first user, then closes registration", async () => {
    expect((await registerUser(db, " Ann@Example.com ", PW, false)).ok).toBe(true);
    const second = await registerUser(db, "bob@example.com", PW, false);
    expect(second).toEqual({ ok: false, error: "Registration is closed." });
  });
  it("allows more users when enabled, rejects duplicates generically", async () => {
    expect((await registerUser(db, "bob@example.com", PW, true)).ok).toBe(true);
    expect(await registerUser(db, "BOB@example.com", PW, true)).toEqual({ ok: false, error: "Registration failed." });
  });
  it("rejects short, long and invalid input", async () => {
    expect((await registerUser(db, "c@example.com", "short", true)).ok).toBe(false);
    expect((await registerUser(db, "c@example.com", "x".repeat(129), true)).ok).toBe(false);
    expect((await registerUser(db, "not-an-email", PW, true)).ok).toBe(false);
    expect((await registerUser(db, { $ne: 1 }, PW, true)).ok).toBe(false);
  });
  it("logs in with normalised email, fails generically otherwise", async () => {
    expect((await verifyLogin(db, "ANN@example.com", PW)).ok).toBe(true);
    const wrong = await verifyLogin(db, "ann@example.com", "wrong password!!");
    const unknown = await verifyLogin(db, "nobody@example.com", PW);
    expect(wrong).toEqual(unknown);
    expect(wrong.ok).toBe(false);
  });
  it("never stores the plaintext password", async () => {
    const rows = await db.select().from(schema.users);
    expect(rows.every((r) => r.passwordHash.startsWith("$argon2id$") && !r.passwordHash.includes(PW))).toBe(true);
  });
  it("normalisation is idempotent", () => {
    const e = "ＡＢＣ@Example.com";
    expect(normalizeEmail(normalizeEmail(e))).toBe(normalizeEmail(e));
  });
});
