import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// The eight IT programmes of «Компютърно обучение» are courses, hidden until the office announces
// them (the user, 10.12.2026, Trello #62): Компютри, периферия и мрежи · Текстообработка ·
// Електронни таблици · Презентации · Интернет и e-mail клиенти · Бази данни · Web и графичен
// дизайн · Специализиран софтуер. They are course records since the first staging seed, published
// and running, so the computer page listed all eight as cards. No schema change. Each is hidden
// («Скрий напълно») only while it still is as imported: in the computer branch, running, and
// without a group. One the office gave a group, or switched itself, is left alone. «Покажи
// отново» in the admin brings a course back. SQL only (docs/git-workflow.md).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   WITH imported AS (
     SELECT c."id" FROM "courses" c
      WHERE c."category" = 'computer' AND c."availability" = 'running'
        AND EXISTS (SELECT 1 FROM "courses_locales" l
                     WHERE l."_parent_id" = c."id" AND l."slug" IN (
                       'kompyutri-periferia-i-mrezhi', 'tekstoobrabotka', 'elektronni-tablitsi',
                       'prezentatsii', 'internet-i-e-mail-klienti', 'bazi-danni',
                       'web-i-grafichen-dizayn', 'spetsializiran-softuer'))
        AND NOT EXISTS (SELECT 1 FROM "groups" g WHERE g."course_id" = c."id")
   ), versions AS (
     UPDATE "_courses_v" v SET "version_availability" = 'hidden'
       FROM imported WHERE v."parent_id" = imported."id"
   )
   UPDATE "courses" c SET "availability" = 'hidden' FROM imported WHERE c."id" = imported."id";`)
}

// The courses aren't shown again: nothing records which of them this hid.
export async function down(_: MigrateDownArgs): Promise<void> {}
