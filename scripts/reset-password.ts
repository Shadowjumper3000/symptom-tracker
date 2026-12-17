// Admin password reset: DATABASE_URL=... npm run admin:reset-password -- user@example.com 'new password'
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "../src/db";
import { emailSchema, hashPassword, passwordSchema } from "../src/lib/password";

const [rawEmail, rawPw] = process.argv.slice(2);
const email = emailSchema.parse(rawEmail);
const pw = passwordSchema.parse(rawPw);
const client = postgres(process.env.DATABASE_URL ?? "");
const db = drizzle(client, { schema });
const [u] = await db.update(schema.users).set({ passwordHash: await hashPassword(pw) }).where(eq(schema.users.email, email)).returning({ id: schema.users.id });
if (!u) { console.error("No such user."); process.exit(1); }
await db.delete(schema.sessions).where(eq(schema.sessions.userId, u.id)); // log out everywhere
await client.end();
console.log("Password reset; all sessions revoked.");
