import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Trello #28: «Провежда се» on courses and professions, apart from publishing. Every existing
// record and version starts running, so nothing on the site changes until someone uses «Скрий».

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_courses_availability" AS ENUM('running', 'paused', 'hidden');
  CREATE TYPE "public"."enum__courses_v_version_availability" AS ENUM('running', 'paused', 'hidden');
  CREATE TYPE "public"."enum_professions_availability" AS ENUM('running', 'paused', 'hidden');
  CREATE TYPE "public"."enum__professions_v_version_availability" AS ENUM('running', 'paused', 'hidden');
  ALTER TABLE "courses" ADD COLUMN "availability" "enum_courses_availability" DEFAULT 'running';
  ALTER TABLE "_courses_v" ADD COLUMN "version_availability" "enum__courses_v_version_availability" DEFAULT 'running';
  ALTER TABLE "professions" ADD COLUMN "availability" "enum_professions_availability" DEFAULT 'running';
  ALTER TABLE "_professions_v" ADD COLUMN "version_availability" "enum__professions_v_version_availability" DEFAULT 'running';
  CREATE INDEX "courses_availability_idx" ON "courses" USING btree ("availability");
  CREATE INDEX "_courses_v_version_version_availability_idx" ON "_courses_v" USING btree ("version_availability");
  CREATE INDEX "professions_availability_idx" ON "professions" USING btree ("availability");
  CREATE INDEX "_professions_v_version_version_availability_idx" ON "_professions_v" USING btree ("version_availability");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "courses_availability_idx";
  DROP INDEX "_courses_v_version_version_availability_idx";
  DROP INDEX "professions_availability_idx";
  DROP INDEX "_professions_v_version_version_availability_idx";
  ALTER TABLE "courses" DROP COLUMN "availability";
  ALTER TABLE "_courses_v" DROP COLUMN "version_availability";
  ALTER TABLE "professions" DROP COLUMN "availability";
  ALTER TABLE "_professions_v" DROP COLUMN "version_availability";
  DROP TYPE "public"."enum_courses_availability";
  DROP TYPE "public"."enum__courses_v_version_availability";
  DROP TYPE "public"."enum_professions_availability";
  DROP TYPE "public"."enum__professions_v_version_availability";`)
}
