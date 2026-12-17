ALTER TABLE "symptom_entries" ADD COLUMN "pain_character" text;--> statement-breakpoint
ALTER TABLE "symptoms" ADD COLUMN "is_pain" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Make existing per-user duplicates (case-insensitive) unique before the index; later ones get a short id suffix.
UPDATE "symptoms" s SET "name" = s."name" || ' (' || substr(s."id"::text, 1, 4) || ')'
 WHERE s."user_id" IS NOT NULL AND EXISTS (SELECT 1 FROM "symptoms" o WHERE o."user_id" = s."user_id" AND lower(o."name") = lower(s."name") AND o."id" < s."id");--> statement-breakpoint
CREATE UNIQUE INDEX "symptoms_user_name" ON "symptoms" USING btree ("user_id",lower("name"));--> statement-breakpoint
INSERT INTO "symptoms" ("name") SELECT 'Knee pain' WHERE NOT EXISTS (SELECT 1 FROM "symptoms" WHERE "user_id" IS NULL AND "name" = 'Knee pain');--> statement-breakpoint
UPDATE "symptoms" SET "is_pain" = true WHERE "user_id" IS NULL AND "name" IN ('Headache', 'Migraine', 'Knee pain', 'Joint pain', 'Back pain');
