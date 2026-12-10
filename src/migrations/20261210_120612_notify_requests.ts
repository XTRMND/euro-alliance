import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Уведоми ме» (Trello #55): the `notify_requests` table for the e-mails left to hear about a
// course's or a programme's next group: the address, its course or programme, the consent's time
// and wording version, the status. One row per address and target (the unique index on `email`
// and `target_key`). Additive: Payload's generated statements, as they are.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_notify_requests_status" AS ENUM('waiting', 'notified');
  CREATE TABLE "notify_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_notify_requests_status" DEFAULT 'waiting' NOT NULL,
  	"email" varchar NOT NULL,
  	"course_id" integer,
  	"program_id" integer,
  	"target_key" varchar NOT NULL,
  	"consent_at" timestamp(3) with time zone NOT NULL,
  	"consent_version" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "notify_requests_id" integer;
  ALTER TABLE "notify_requests" ADD CONSTRAINT "notify_requests_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notify_requests" ADD CONSTRAINT "notify_requests_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "notify_requests_course_idx" ON "notify_requests" USING btree ("course_id");
  CREATE INDEX "notify_requests_program_idx" ON "notify_requests" USING btree ("program_id");
  CREATE INDEX "notify_requests_target_key_idx" ON "notify_requests" USING btree ("target_key");
  CREATE INDEX "notify_requests_updated_at_idx" ON "notify_requests" USING btree ("updated_at");
  CREATE INDEX "notify_requests_created_at_idx" ON "notify_requests" USING btree ("created_at");
  CREATE UNIQUE INDEX "email_targetKey_idx" ON "notify_requests" USING btree ("email","target_key");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notify_requests_fk" FOREIGN KEY ("notify_requests_id") REFERENCES "public"."notify_requests"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_notify_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("notify_requests_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "notify_requests" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "notify_requests" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_notify_requests_fk";
  
  DROP INDEX "payload_locked_documents_rels_notify_requests_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "notify_requests_id";
  DROP TYPE "public"."enum_notify_requests_status";`)
}
