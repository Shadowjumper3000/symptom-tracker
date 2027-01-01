import { sql } from "drizzle-orm";
import { pgTable, uuid, text, timestamp, integer, doublePrecision, index, boolean, uniqueIndex } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(), // normalised (NFKC, lowercase)
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  checkInOrder: text("check_in_order"), // JSON list of check-in tile ids; null = default order
});

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(), // sha256 of the cookie token; raw token is never stored
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const PERSISTENCE = ["brief", "hours", "all_day", "ongoing"] as const;
export const PAIN_CHARACTERS = ["aching", "burning", "sharp", "stabbing", "throbbing", "dull", "cramping", "tingling"] as const;
export const MED_KINDS = ["medication", "supplement"] as const;
export const MEASURE_KINDS = ["temperature", "pulse", "blood_pressure", "weight", "custom"] as const;
export const INTAKE_KINDS = ["meal", "drink", "water"] as const;
export const FACTOR_GROUPS = ["general", "weather"] as const;

// userId null = system preset, visible to everyone and not editable.
export const symptoms = pgTable("symptoms", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  isPain: boolean("is_pain").notNull().default(false), // pain-type symptoms get the pain details and body map
  archivedAt: timestamp("archived_at", { withTimezone: true }),
}, (t) => [uniqueIndex("symptoms_user_name").on(t.userId, sql`lower(${t.name})`)]); // case-insensitive per user

export const symptomEntries = pgTable("symptom_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  symptomId: uuid("symptom_id").notNull().references(() => symptoms.id),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  severity: integer("severity").notNull(),
  pain: integer("pain").notNull(),
  persistence: text("persistence", { enum: PERSISTENCE }).notNull(),
  painCharacter: text("pain_character", { enum: PAIN_CHARACTERS }),
  regions: text("regions").array().notNull().default(sql`ARRAY[]::text[]`), // body region ids, see src/lib/regions.ts
  note: text("note"),
}, (t) => [index("entries_user_time").on(t.userId, t.occurredAt)]);

export const medications = pgTable("medications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  dose: text("dose").notNull(), // default dose, free text number
  unit: text("unit").notNull(),
  kind: text("kind", { enum: MED_KINDS }).notNull(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
});

export const medLogs = pgTable("med_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  medicationId: uuid("medication_id").notNull().references(() => medications.id),
  takenAt: timestamp("taken_at", { withTimezone: true }).notNull(),
  dose: text("dose").notNull(),
  note: text("note"),
}, (t) => [index("medlogs_user_time").on(t.userId, t.takenAt)]);

// userId null = system preset chip, visible to everyone and not editable.
export const factors = pgTable("factors", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  group: text("group", { enum: FACTOR_GROUPS }).notNull().default("general"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
}, (t) => [uniqueIndex("factors_user_name").on(t.userId, sql`lower(${t.name})`)]);

export const factorLogs = pgTable("factor_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  factorId: uuid("factor_id").notNull().references(() => factors.id),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
}, (t) => [index("factorlogs_user_time").on(t.userId, t.occurredAt)]);

export const moodLogs = pgTable("mood_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  mood: integer("mood").notNull(), // 1 (very low) to 5 (very good)
  note: text("note"),
}, (t) => [index("moodlogs_user_time").on(t.userId, t.occurredAt)]);

export const measurements = pgTable("measurements", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  kind: text("kind", { enum: MEASURE_KINDS }).notNull(),
  label: text("label"), // name of a custom measurement
  value: doublePrecision("value").notNull(), // systolic for blood pressure
  value2: doublePrecision("value2"), // diastolic for blood pressure
  unit: text("unit").notNull(),
}, (t) => [index("measurements_user_time").on(t.userId, t.occurredAt)]);

export const intakeLogs = pgTable("intake_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  kind: text("kind", { enum: INTAKE_KINDS }).notNull(),
  name: text("name").notNull(),
  amountMl: integer("amount_ml"),
  caffeineMg: integer("caffeine_mg"),
  clientId: text("client_id"), // optional id from a remote source; retries with the same id do not duplicate
}, (t) => [index("intake_user_time").on(t.userId, t.occurredAt), uniqueIndex("intake_client_id").on(t.userId, t.clientId)]);

export const journalEntries = pgTable("journal_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  body: text("body").notNull(),
}, (t) => [index("journal_user_time").on(t.userId, t.occurredAt)]);

export const apiKeys = pgTable("api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  keyHash: text("key_hash").notNull().unique(), // sha256 hex of the key; the key itself is shown once and never stored
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

// One row per browser/device a user enabled notifications on. The endpoint is a bearer URL; dead ones are deleted on 404/410.
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("push_subs_user").on(t.userId)]);

// timeOfDay is Europe/Berlin wall-clock "HH:MM"; nextFireAt is the precomputed UTC instant of the next fire.
export const reminders = pgTable("reminders", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  label: text("label"), // null = the default text
  timeOfDay: text("time_of_day").notNull(),
  repeatDaily: boolean("repeat_daily").notNull().default(true),
  enabled: boolean("enabled").notNull().default(true),
  isDefault: boolean("is_default").notNull().default(false), // the built-in 08:00 reminder
  nextFireAt: timestamp("next_fire_at", { withTimezone: true }).notNull(),
}, (t) => [index("reminders_due").on(t.enabled, t.nextFireAt), index("reminders_user").on(t.userId)]);
