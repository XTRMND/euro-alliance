import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Two content fixes, by the user (11.12.2026). No schema change; SQL only.
//
// «Обучение с ваучери»: «компютърни курсове нямаме планирани засега» (the client, the same day),
// so the page drops the «Цифрова компетентност» card and its bubble counts the English courses
// only: «6 курса» becomes «4 курса» (the «Многоезикова компетентност» card's four). Only while the
// page still reads as seeded: a bubble the office changed, or a card it renamed, is left alone.
//
// «Защита на личните данни»: the «Уведоми ме» form (v0.66.0) gets its line in «Данни, които ни
// предоставяте»: what it keeps (the e-mail, the course or programme, when consent was given), on
// what basis (consent) and for how long (until notified, at most a year: what the site does).
// Added once, at the end of that section's list, only if the section doesn't mention it yet.
//
// «История»: the 2013 milestone (the client's, on staging) gets the «Флагче» sticker made for it
// in v0.67.0, if it has no sticker yet (the user: «сложи флагчето»). A database without that year
// is unchanged.
//
// Every version is changed with the page, so the admin shows the same as the site.

const notifyLabel = 'Имейл за известие:'
const notifyText =
  ' когато поискате да ви уведомим за нова група («Уведоми ме»), записваме само имейла ви, курса или програмата и кога сте дали съгласие. Обработваме го с ваше съгласие (чл. 6, пар. 1, б. „а“) и го изтриваме, след като ви уведомим, или най-късно след една година.'
const section = 'Данни, които ни предоставяте'

const addNotify = (table: 'legal_pages_sections_locales' | '_legal_pages_v_version_sections_locales') => sql`
  UPDATE ${sql.identifier(table)}
     SET "body" = jsonb_insert(
       "body",
       '{root,children,1,children,-1}',
       jsonb_build_object(
         'type', 'listitem',
         'value', jsonb_array_length("body" #> '{root,children,1,children}') + 1,
         'format', '',
         'indent', 0,
         'version', 1,
         'direction', 'ltr',
         'children', jsonb_build_array(
           jsonb_build_object('mode', 'normal', 'text', ${notifyLabel}::text, 'type', 'text',
             'style', '', 'detail', 0, 'format', 1, 'version', 1),
           jsonb_build_object('mode', 'normal', 'text', ${notifyText}::text, 'type', 'text',
             'style', '', 'detail', 0, 'format', 0, 'version', 1)
         )
       ),
       true
     )
   WHERE "heading" = ${section}
     AND "body" #>> '{root,children,1,type}' = 'list'
     AND strpos("body"::text, 'Уведоми ме') = 0`

const dropNotify = (table: 'legal_pages_sections_locales' | '_legal_pages_v_version_sections_locales') => sql`
  UPDATE ${sql.identifier(table)}
     SET "body" = jsonb_set(
       "body",
       '{root,children,1,children}',
       (SELECT coalesce(jsonb_agg(item ORDER BY i), '[]'::jsonb)
          FROM jsonb_array_elements("body" #> '{root,children,1,children}') WITH ORDINALITY AS t(item, i)
         WHERE strpos(item::text, 'Уведоми ме') = 0)
     )
   WHERE "heading" = ${section}
     AND "body" #>> '{root,children,1,type}' = 'list'
     AND strpos("body" #>> '{root,children,1}', 'Уведоми ме') > 0`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "programs" SET "hero_count_bubble_value" = '4'
    WHERE "type" = 'vouchers' AND "hero_count_bubble_value" = '6'`)
  await db.execute(sql`
   UPDATE "_programs_v" SET "version_hero_count_bubble_value" = '4'
    WHERE "version_type" = 'vouchers' AND "version_hero_count_bubble_value" = '6'`)
  await db.execute(sql`
   DELETE FROM "programs_blocks_system_cards_cards"
    WHERE "id" IN (
      SELECT c."id" FROM "programs_blocks_system_cards_cards" c
        JOIN "programs_blocks_system_cards_cards_locales" l ON l."_parent_id" = c."id"
        JOIN "programs_blocks_system_cards" b ON b."id" = c."_parent_id"
        JOIN "programs" p ON p."id" = b."_parent_id"
       WHERE p."type" = 'vouchers' AND l."name" = 'Цифрова компетентност')`)
  await db.execute(sql`
   DELETE FROM "_programs_v_blocks_system_cards_cards"
    WHERE "id" IN (
      SELECT c."id" FROM "_programs_v_blocks_system_cards_cards" c
        JOIN "_programs_v_blocks_system_cards_cards_locales" l ON l."_parent_id" = c."id"
        JOIN "_programs_v_blocks_system_cards" b ON b."id" = c."_parent_id"
        JOIN "_programs_v" v ON v."id" = b."_parent_id"
       WHERE v."version_type" = 'vouchers' AND l."name" = 'Цифрова компетентност')`)
  await db.execute(addNotify('legal_pages_sections_locales'))
  await db.execute(addNotify('_legal_pages_v_version_sections_locales'))
  await db.execute(sql`
   UPDATE "about_history_items" SET "sticker" = 'pennant'
    WHERE btrim("year") = '2013' AND "sticker" IS NULL`)
}

// The bubble goes back to «6 курса», the privacy line comes out and 2013 loses its pennant. The digital card isn't put
// back: its text is in git (src/seed/programs.ts before v0.80.1), and the office can add it again.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "programs" SET "hero_count_bubble_value" = '6'
    WHERE "type" = 'vouchers' AND "hero_count_bubble_value" = '4'`)
  await db.execute(sql`
   UPDATE "_programs_v" SET "version_hero_count_bubble_value" = '6'
    WHERE "version_type" = 'vouchers' AND "version_hero_count_bubble_value" = '4'`)
  await db.execute(dropNotify('legal_pages_sections_locales'))
  await db.execute(dropNotify('_legal_pages_v_version_sections_locales'))
  await db.execute(sql`
   UPDATE "about_history_items" SET "sticker" = NULL
    WHERE btrim("year") = '2013' AND "sticker" = 'pennant'`)
}
