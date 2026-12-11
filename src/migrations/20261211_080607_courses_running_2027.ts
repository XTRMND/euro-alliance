import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// What runs, by the client's word (11.12.2026, through the user): «за земеделците – Иновации и
// екологични практики в растителната защита, 150 часа – от 25.01 … Устойчиво управление, екология
// и иновации в земеделските стопанства – 50 часа от 14.01.2027; двата са от 2027 г.; езикови и
// компютърни курсове нямаме планирани засега; ще имаме и за Английски език с ваучери, но нямаме
// определени дати». The user: update the courses, show these, hide all the others.
//
// No schema change. On an existing database:
// - each of the farmers' two courses gets a group starting on its day (25.01.2027 and 14.01.2027),
//   unless it already has one starting that day;
// - «Английски език A2–B2» gets its running group of 10.11.2026, by the client's second message
//   the same day: «Имаме два текущи курса с ваучери, в които можем да включваме и хора с плащане:
//   Английски език ниво А1 А2 В1 с ваучери от АЗ, начало 22.10.26 г., и Английски език ниво А2 В1
//   В2 с ваучери от АЗ, начало 10.11.26 г.» (A1–B1's group of 22.10.2026 is already there, from
//   the old site);
// - those two and the three English voucher courses (A1–B1, A2–B2, B1–C1) are running;
// - every other course is left with its notice («Остави страницата с бележка»: the page stays
//   with «В момента не се провежда» and «Уведоми ме», out of every list), unless it is already
//   switched off. The office shows one again with «Покажи отново».
// Nothing is deleted: the other courses keep their groups and prices. SQL only.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   INSERT INTO "groups" ("course_id", "start")
   SELECT c."id", d."start"::timestamptz
     FROM (VALUES
       ('inovatsii-i-ekologichni-praktiki-v-rastitelnata-zashtita', '2027-01-25T00:00:00.000Z'),
       ('ustoychivo-upravlenie-ekologia-i-inovatsii-v-zemedelskite-stopanstva', '2027-01-14T00:00:00.000Z'),
       ('angliyski-ezik-a2-b2', '2026-11-10T00:00:00.000Z')
     ) AS d("slug", "start")
     JOIN "courses_locales" l ON l."slug" = d."slug" AND l."_locale" = 'bg'
     JOIN "courses" c ON c."id" = l."_parent_id"
    WHERE NOT EXISTS (SELECT 1 FROM "groups" g
                       WHERE g."course_id" = c."id" AND g."start" = d."start"::timestamptz);

   WITH shown AS (
     SELECT l."_parent_id" AS "id" FROM "courses_locales" l
      WHERE l."_locale" = 'bg' AND l."slug" IN (
        'inovatsii-i-ekologichni-praktiki-v-rastitelnata-zashtita',
        'ustoychivo-upravlenie-ekologia-i-inovatsii-v-zemedelskite-stopanstva',
        'angliyski-ezik-a1-b1', 'angliyski-ezik-a2-b2', 'angliyski-ezik-b1-c1')
   ), on_versions AS (
     UPDATE "_courses_v" v SET "version_availability" = 'running'
       FROM shown WHERE v."parent_id" = shown."id" AND v."version_availability" <> 'running'
   ), off_versions AS (
     UPDATE "_courses_v" v SET "version_availability" = 'paused'
      WHERE v."parent_id" NOT IN (SELECT "id" FROM shown)
        AND (v."version_availability" = 'running' OR v."version_availability" IS NULL)
   ), turned_on AS (
     UPDATE "courses" c SET "availability" = 'running'
       FROM shown WHERE c."id" = shown."id" AND c."availability" <> 'running'
   )
   UPDATE "courses" c SET "availability" = 'paused'
    WHERE c."id" NOT IN (SELECT "id" FROM shown)
      AND (c."availability" = 'running' OR c."availability" IS NULL);`)
}

// Not undone: nothing records which courses this switched.
export async function down(_: MigrateDownArgs): Promise<void> {}
