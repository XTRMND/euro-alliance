import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Езикови курсове» in the header, where «Курсове» was (the user, 07.12.2026): the link goes to
// the language courses' listing since v0.45.0. No schema change. The navigation is the client's,
// and the seed only fills an empty one, so an existing header gets the new label once: only a
// link to the listing that still has the seeded label. Renamed in the admin afterwards, it stays.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "navigation_header_left_locales" t SET "label" = 'Езикови курсове'
   FROM "navigation_header_left" l
   WHERE t."_parent_id" = l."id" AND t."_locale" = 'bg' AND t."label" = 'Курсове'
     AND l."type" = 'page' AND l."page" IN ('courses', 'languageCourses');`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "navigation_header_left_locales" t SET "label" = 'Курсове'
   FROM "navigation_header_left" l
   WHERE t."_parent_id" = l."id" AND t."_locale" = 'bg' AND t."label" = 'Езикови курсове'
     AND l."type" = 'page' AND l."page" IN ('courses', 'languageCourses');`)
}
