import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// «Тест за входно ниво» on a language programme for adults (Trello #81): the Google Form's
// address, its levels and its number of questions. English and German for adults get the centre's
// two forms (EA, 22.12.2026): English A1–B2, German A1–B1 (the forms' titles and descriptions),
// 100 questions each. A record that already has an address keeps it.

const tests = [
  {
    language: 'english',
    url: 'https://docs.google.com/forms/d/e/1FAIpQLSdjr8jh3fOaSHwir-n7qpHxBfs0IuMABFXQpI6t9YdeIQ5gmA/viewform',
    from: 'A1',
    to: 'B2',
  },
  {
    language: 'german',
    url: 'https://docs.google.com/forms/d/e/1FAIpQLSf-PT4vLonK8tE3bs7oaOANdAHPDKqLYowrTZWkwD0YRsbB4A/viewform',
    from: 'A1',
    to: 'B1',
  },
]

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_programs_level_test_level_from" AS ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2');
  CREATE TYPE "public"."enum_programs_level_test_level_to" AS ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2');
  CREATE TYPE "public"."enum__programs_v_version_level_test_level_from" AS ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2');
  CREATE TYPE "public"."enum__programs_v_version_level_test_level_to" AS ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2');
  ALTER TABLE "programs" ADD COLUMN "level_test_form_url" varchar;
  ALTER TABLE "programs" ADD COLUMN "level_test_level_from" "enum_programs_level_test_level_from";
  ALTER TABLE "programs" ADD COLUMN "level_test_level_to" "enum_programs_level_test_level_to";
  ALTER TABLE "programs" ADD COLUMN "level_test_questions" numeric DEFAULT 100;
  ALTER TABLE "_programs_v" ADD COLUMN "version_level_test_form_url" varchar;
  ALTER TABLE "_programs_v" ADD COLUMN "version_level_test_level_from" "enum__programs_v_version_level_test_level_from";
  ALTER TABLE "_programs_v" ADD COLUMN "version_level_test_level_to" "enum__programs_v_version_level_test_level_to";
  ALTER TABLE "_programs_v" ADD COLUMN "version_level_test_questions" numeric DEFAULT 100;`)
  for (const test of tests) {
    await db.execute(sql`
     UPDATE "programs" SET "level_test_form_url" = ${test.url},
       "level_test_level_from" = ${test.from}, "level_test_level_to" = ${test.to},
       "level_test_questions" = 100
      WHERE "type" = 'language' AND "language" = ${test.language} AND "audience" = 'adults'
        AND "level_test_form_url" IS NULL`)
    await db.execute(sql`
     UPDATE "_programs_v" SET "version_level_test_form_url" = ${test.url},
       "version_level_test_level_from" = ${test.from}, "version_level_test_level_to" = ${test.to},
       "version_level_test_questions" = 100
      WHERE "version_type" = 'language' AND "version_language" = ${test.language}
        AND "version_audience" = 'adults' AND "version_level_test_form_url" IS NULL`)
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "programs" DROP COLUMN "level_test_form_url";
  ALTER TABLE "programs" DROP COLUMN "level_test_level_from";
  ALTER TABLE "programs" DROP COLUMN "level_test_level_to";
  ALTER TABLE "programs" DROP COLUMN "level_test_questions";
  ALTER TABLE "_programs_v" DROP COLUMN "version_level_test_form_url";
  ALTER TABLE "_programs_v" DROP COLUMN "version_level_test_level_from";
  ALTER TABLE "_programs_v" DROP COLUMN "version_level_test_level_to";
  ALTER TABLE "_programs_v" DROP COLUMN "version_level_test_questions";
  DROP TYPE "public"."enum_programs_level_test_level_from";
  DROP TYPE "public"."enum_programs_level_test_level_to";
  DROP TYPE "public"."enum__programs_v_version_level_test_level_from";
  DROP TYPE "public"."enum__programs_v_version_level_test_level_to";`)
}
