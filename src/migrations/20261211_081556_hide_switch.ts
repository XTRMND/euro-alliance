import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Провежда се» on a programme's page and on a programme for teachers (Trello #61): the same
// switch a course and a profession have. Additive, Payload's generated statements as they are:
// every existing row takes the default, `running`, so everything visible today stays visible.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_programs_availability" AS ENUM('running', 'paused', 'hidden');
  CREATE TYPE "public"."enum__programs_v_version_availability" AS ENUM('running', 'paused', 'hidden');
  CREATE TYPE "public"."enum_teacher_programmes_availability" AS ENUM('running', 'paused', 'hidden');
  CREATE TYPE "public"."enum__teacher_programmes_v_version_availability" AS ENUM('running', 'paused', 'hidden');
  ALTER TABLE "programs" ADD COLUMN "availability" "enum_programs_availability" DEFAULT 'running';
  ALTER TABLE "_programs_v" ADD COLUMN "version_availability" "enum__programs_v_version_availability" DEFAULT 'running';
  ALTER TABLE "teacher_programmes" ADD COLUMN "availability" "enum_teacher_programmes_availability" DEFAULT 'running';
  ALTER TABLE "_teacher_programmes_v" ADD COLUMN "version_availability" "enum__teacher_programmes_v_version_availability" DEFAULT 'running';
  CREATE INDEX "programs_availability_idx" ON "programs" USING btree ("availability");
  CREATE INDEX "_programs_v_version_version_availability_idx" ON "_programs_v" USING btree ("version_availability");
  CREATE INDEX "teacher_programmes_availability_idx" ON "teacher_programmes" USING btree ("availability");
  CREATE INDEX "_teacher_programmes_v_version_version_availability_idx" ON "_teacher_programmes_v" USING btree ("version_availability");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "programs_availability_idx";
  DROP INDEX "_programs_v_version_version_availability_idx";
  DROP INDEX "teacher_programmes_availability_idx";
  DROP INDEX "_teacher_programmes_v_version_version_availability_idx";
  ALTER TABLE "programs" DROP COLUMN "availability";
  ALTER TABLE "_programs_v" DROP COLUMN "version_availability";
  ALTER TABLE "teacher_programmes" DROP COLUMN "availability";
  ALTER TABLE "_teacher_programmes_v" DROP COLUMN "version_availability";
  DROP TYPE "public"."enum_programs_availability";
  DROP TYPE "public"."enum__programs_v_version_availability";
  DROP TYPE "public"."enum_teacher_programmes_availability";
  DROP TYPE "public"."enum__teacher_programmes_v_version_availability";`)
}
