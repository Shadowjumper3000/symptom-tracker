import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema>;
let db: Db | undefined;

/** Tests inject an in-process Postgres (pglite) here. */
export function setDb(d: unknown) { db = d as Db; }

let ready: Promise<Db> | undefined;
/** Connects and migrates once; concurrent first requests share one promise (parallel migrations race and fail). */
export function getDb(): Promise<Db> {
  if (db) return Promise.resolve(db);
  ready ??= (async () => {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is required");
    const d = drizzle(postgres(url, { max: 10 }), { schema });
    await migrate(d, { migrationsFolder: "drizzle" });
    return (db = d);
  })().catch((e) => { ready = undefined; throw e; });
  return ready;
}
export { schema };
export * from "./schema";
