import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Trello #68: a programme for teachers has its code, shown before its title as on the old site.
// The official list's codes are 38010000 + its number (38010001 for 01 … 38010029 for 29;
// seed/teacher-programmes.json), so a programme numbered 01–29 gets its code, in the record and in
// its versions. A programme the office added with another number gets none: it can be typed in.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "teacher_programmes" ADD COLUMN "code" varchar;
  ALTER TABLE "_teacher_programmes_v" ADD COLUMN "version_code" varchar;
  UPDATE "teacher_programmes" SET "code" = '380100' || "number"
    WHERE "number" ~ '^(0[1-9]|1[0-9]|2[0-9])$';
  UPDATE "_teacher_programmes_v" SET "version_code" = '380100' || "version_number"
    WHERE "version_number" ~ '^(0[1-9]|1[0-9]|2[0-9])$';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "teacher_programmes" DROP COLUMN "code";
  ALTER TABLE "_teacher_programmes_v" DROP COLUMN "version_code";`)
}
