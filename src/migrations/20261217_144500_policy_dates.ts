import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Последна актуализация» on the two policies (v0.96.1; the user, 17.12.2026: the text promises
// the date of the last change, and none showed). A policy without a date gets the day its text
// last changed in the repository, as the base seed now has it (src/seed/legal.ts): the privacy
// policy 11.12.2026, the cookie policy 01.11.2026. A date the office has set stays. No schema
// change. The page and its latest version alike, so the admin shows what the site does.
const days: [string, string][] = [
  ['privacy', '2026-12-10T22:00:00.000Z'],
  ['cookies', '2026-10-31T22:00:00.000Z'],
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [page, day] of days) {
    await db.execute(
      sql`UPDATE "legal_pages" SET "updated_on" = ${day} WHERE "page" = ${page} AND "updated_on" IS NULL`,
    )
    await db.execute(
      sql`UPDATE "_legal_pages_v" SET "version_updated_on" = ${day} WHERE "version_page" = ${page} AND "latest" AND "version_updated_on" IS NULL`,
    )
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const [page, day] of days) {
    await db.execute(
      sql`UPDATE "legal_pages" SET "updated_on" = NULL WHERE "page" = ${page} AND "updated_on" = ${day}`,
    )
    await db.execute(
      sql`UPDATE "_legal_pages_v" SET "version_updated_on" = NULL WHERE "version_page" = ${page} AND "latest" AND "version_updated_on" = ${day}`,
    )
  }
}
