import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// A course's «Ниво», «Входно ниво» and «Втори етикет на картата» become choices (v0.89.0; the
// user, 17.12.2026: «this should be selectable… so should the level be»). Staging's validation
// course had «ЗА ВСИЧКИ НИВА ОТ А1 ДО С1 вкл.» in its bubble, «ВАЛИДИРАНЕ» as its tag and «А2»
// with a Cyrillic А. The old texts are read here, with this file's own copy of the reading
// (src/lib/course-levels.ts may change later; a migration must not), into the new columns, for
// the courses and their versions; then the text columns go. A text it can't read is logged and
// left empty (the field then hides its element), never guessed.

const levels = ['P2', 'P3', 'P4', 'S1', 'S2', 'S3', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']
  .concat(Array.from({ length: 12 }, (_, i) => String(i + 1)))
const cefr = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

const latin = (text: string) =>
  text
    .toUpperCase()
    .replace(/[АВСРЕ]/g, (c) => ({ А: 'A', В: 'B', С: 'C', Р: 'P', Е: 'E' })[c] ?? c)

function readLevel(text: string): { from: string; to: string | null } | null {
  const tokens = (
    latin(text).match(/(?<![A-Z0-9])(?:[ABC][12]|[PS]\d|\d{1,2})(?![A-Z0-9])/g) ?? []
  ).filter((token) => levels.includes(token))
  if (!tokens.length) return null
  const from = tokens[0]!
  const to = tokens.at(-1)!
  return { from, to: to === from ? null : to }
}

function readEntryLevel(text: string): string | null {
  if (/тест/i.test(text)) return 'placementTest'
  const level = latin(text.trim())
  return cefr.includes(level) ? level : null
}

function readCardTag(text: string): string | null {
  const plain = text.trim().toLowerCase()
  if (plain === 'групово и индивидуално') return 'groupAndIndividual'
  if (plain === 'валидиране') return 'validation'
  if (/програми.*кредит/.test(plain)) return 'teacherProgrammes'
  return null
}

type Rows = { rows: Record<string, string | null>[] }

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_courses_card_tag" AS ENUM('groupAndIndividual', 'validation', 'teacherProgrammes');
  CREATE TYPE "public"."enum_courses_level_from" AS ENUM('P2', 'P3', 'P4', 'S1', 'S2', 'S3', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12');
  CREATE TYPE "public"."enum_courses_level_to" AS ENUM('P2', 'P3', 'P4', 'S1', 'S2', 'S3', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12');
  CREATE TYPE "public"."enum_courses_entry_level" AS ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'placementTest');
  CREATE TYPE "public"."enum__courses_v_version_card_tag" AS ENUM('groupAndIndividual', 'validation', 'teacherProgrammes');
  CREATE TYPE "public"."enum__courses_v_version_level_from" AS ENUM('P2', 'P3', 'P4', 'S1', 'S2', 'S3', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12');
  CREATE TYPE "public"."enum__courses_v_version_level_to" AS ENUM('P2', 'P3', 'P4', 'S1', 'S2', 'S3', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12');
  CREATE TYPE "public"."enum__courses_v_version_entry_level" AS ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'placementTest');
  ALTER TABLE "courses" ADD COLUMN "card_tag" "enum_courses_card_tag";
  ALTER TABLE "courses" ADD COLUMN "level_from" "enum_courses_level_from";
  ALTER TABLE "courses" ADD COLUMN "level_to" "enum_courses_level_to";
  ALTER TABLE "_courses_v" ADD COLUMN "version_card_tag" "enum__courses_v_version_card_tag";
  ALTER TABLE "_courses_v" ADD COLUMN "version_level_from" "enum__courses_v_version_level_from";
  ALTER TABLE "_courses_v" ADD COLUMN "version_level_to" "enum__courses_v_version_level_to";`)

  const unread: string[] = []

  // «Ниво»: «A1–B1» → A1, B1.
  for (const [table, column, from, to] of [
    ['courses', 'level', 'level_from', 'level_to'],
    ['_courses_v', 'version_level', 'version_level_from', 'version_level_to'],
  ] as const) {
    const { rows } = (await db.execute(
      sql`SELECT DISTINCT ${sql.identifier(column)} AS text FROM ${sql.identifier(table)} WHERE ${sql.identifier(column)} IS NOT NULL`,
    )) as Rows
    for (const { text } of rows) {
      const level = readLevel(text!)
      if (!level) {
        if (table === 'courses') unread.push(`«Ниво» «${text}»`)
        continue
      }
      await db.execute(
        sql`UPDATE ${sql.identifier(table)} SET ${sql.identifier(from)} = ${level.from}, ${sql.identifier(to)} = ${level.to} WHERE ${sql.identifier(column)} = ${text}`,
      )
    }
  }

  // «Входно ниво»: the column keeps its name; its texts become the choices' values first.
  for (const [table, column] of [
    ['courses', 'entry_level'],
    ['_courses_v', 'version_entry_level'],
  ] as const) {
    const { rows } = (await db.execute(
      sql`SELECT DISTINCT ${sql.identifier(column)} AS text FROM ${sql.identifier(table)} WHERE ${sql.identifier(column)} IS NOT NULL`,
    )) as Rows
    for (const { text } of rows) {
      const entry = readEntryLevel(text!)
      if (!entry && table === 'courses') unread.push(`«Входно ниво» «${text}»`)
      await db.execute(
        sql`UPDATE ${sql.identifier(table)} SET ${sql.identifier(column)} = ${entry} WHERE ${sql.identifier(column)} = ${text}`,
      )
    }
  }
  await db.execute(sql`
  ALTER TABLE "courses" ALTER COLUMN "entry_level" SET DATA TYPE "public"."enum_courses_entry_level" USING "entry_level"::"public"."enum_courses_entry_level";
  ALTER TABLE "_courses_v" ALTER COLUMN "version_entry_level" SET DATA TYPE "public"."enum__courses_v_version_entry_level" USING "version_entry_level"::"public"."enum__courses_v_version_entry_level";`)

  // «Втори етикет на картата»: was translated per language; the Bulgarian text says which.
  for (const [table, locales, column, parent] of [
    ['courses', 'courses_locales', 'card_tag', 'card_tag'],
    ['_courses_v', '_courses_v_locales', 'version_card_tag', 'version_card_tag'],
  ] as const) {
    const { rows } = (await db.execute(
      sql`SELECT DISTINCT ${sql.identifier(column)} AS text FROM ${sql.identifier(locales)} WHERE ${sql.identifier(column)} IS NOT NULL AND "_locale" = 'bg'`,
    )) as Rows
    for (const { text } of rows) {
      const tag = readCardTag(text!)
      if (!tag) {
        if (table === 'courses') unread.push(`«Втори етикет на картата» «${text}»`)
        continue
      }
      await db.execute(
        sql`UPDATE ${sql.identifier(table)} SET ${sql.identifier(parent)} = ${tag} WHERE "id" IN (SELECT "_parent_id" FROM ${sql.identifier(locales)} WHERE "_locale" = 'bg' AND ${sql.identifier(column)} = ${text})`,
      )
    }
  }

  if (unread.length)
    payload.logger.warn(
      `course_choices: not read, left empty (choose in the admin): ${unread.join('; ')}`,
    )

  await db.execute(sql`
  ALTER TABLE "courses" DROP COLUMN "level";
  ALTER TABLE "courses_locales" DROP COLUMN "card_tag";
  ALTER TABLE "_courses_v" DROP COLUMN "version_level";
  ALTER TABLE "_courses_v_locales" DROP COLUMN "version_card_tag";`)
}

// Back to text: «A1–B1», the choice's Bulgarian words. «Според входния тест» comes back as that,
// not as the text it was read from.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "courses" ALTER COLUMN "entry_level" SET DATA TYPE varchar;
  ALTER TABLE "_courses_v" ALTER COLUMN "version_entry_level" SET DATA TYPE varchar;
  UPDATE "courses" SET "entry_level" = 'Според входния тест' WHERE "entry_level" = 'placementTest';
  UPDATE "_courses_v" SET "version_entry_level" = 'Според входния тест' WHERE "version_entry_level" = 'placementTest';
  ALTER TABLE "courses" ADD COLUMN "level" varchar;
  ALTER TABLE "courses_locales" ADD COLUMN "card_tag" varchar;
  ALTER TABLE "_courses_v" ADD COLUMN "version_level" varchar;
  ALTER TABLE "_courses_v_locales" ADD COLUMN "version_card_tag" varchar;
  UPDATE "courses" SET "level" = "level_from"::text || COALESCE('–' || NULLIF("level_to"::text, "level_from"::text), '') WHERE "level_from" IS NOT NULL;
  UPDATE "_courses_v" SET "version_level" = "version_level_from"::text || COALESCE('–' || NULLIF("version_level_to"::text, "version_level_from"::text), '') WHERE "version_level_from" IS NOT NULL;
  UPDATE "courses_locales" AS l SET "card_tag" = CASE c."card_tag"
      WHEN 'groupAndIndividual' THEN 'Групово и индивидуално'
      WHEN 'validation' THEN 'Валидиране'
      ELSE (SELECT count(*) FROM "teacher_programmes" WHERE "_status" = 'published') || ' програми · 1–3 кредита' END
    FROM "courses" AS c WHERE c."id" = l."_parent_id" AND l."_locale" = 'bg' AND c."card_tag" IS NOT NULL;
  UPDATE "_courses_v_locales" AS l SET "version_card_tag" = CASE v."version_card_tag"
      WHEN 'groupAndIndividual' THEN 'Групово и индивидуално'
      WHEN 'validation' THEN 'Валидиране'
      ELSE (SELECT count(*) FROM "teacher_programmes" WHERE "_status" = 'published') || ' програми · 1–3 кредита' END
    FROM "_courses_v" AS v WHERE v."id" = l."_parent_id" AND l."_locale" = 'bg' AND v."version_card_tag" IS NOT NULL;
  ALTER TABLE "courses" DROP COLUMN "card_tag";
  ALTER TABLE "courses" DROP COLUMN "level_from";
  ALTER TABLE "courses" DROP COLUMN "level_to";
  ALTER TABLE "_courses_v" DROP COLUMN "version_card_tag";
  ALTER TABLE "_courses_v" DROP COLUMN "version_level_from";
  ALTER TABLE "_courses_v" DROP COLUMN "version_level_to";
  DROP TYPE "public"."enum_courses_card_tag";
  DROP TYPE "public"."enum_courses_level_from";
  DROP TYPE "public"."enum_courses_level_to";
  DROP TYPE "public"."enum_courses_entry_level";
  DROP TYPE "public"."enum__courses_v_version_card_tag";
  DROP TYPE "public"."enum__courses_v_version_level_from";
  DROP TYPE "public"."enum__courses_v_version_level_to";
  DROP TYPE "public"."enum__courses_v_version_entry_level";`)
}
