import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// One name for the parent of the professions and the programme pages with courses: «Професионално
// обучение», the old site's menu item (the user, 10.12.2026, Trello #62). No schema change. The
// navigation is the client's and the seed only fills an empty one (it already says «Професионално
// обучение»), so a header or a mobile menu whose item still reads «Професии» gets the name once.
// Renamed in the admin afterwards, it stays.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "navigation_header_left_locales" SET "label" = 'Професионално обучение'
    WHERE "_locale" = 'bg' AND "label" = 'Професии';
   UPDATE "navigation_header_right_locales" SET "label" = 'Професионално обучение'
    WHERE "_locale" = 'bg' AND "label" = 'Професии';
   UPDATE "navigation_menu_locales" SET "label" = 'Професионално обучение'
    WHERE "_locale" = 'bg' AND "label" = 'Професии';`)
}

// The old label isn't brought back: nothing records which items had it.
export async function down(_: MigrateDownArgs): Promise<void> {}
