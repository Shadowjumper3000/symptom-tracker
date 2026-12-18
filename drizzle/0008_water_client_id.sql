ALTER TABLE "intake_logs" ADD COLUMN "client_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "intake_client_id" ON "intake_logs" USING btree ("user_id","client_id");