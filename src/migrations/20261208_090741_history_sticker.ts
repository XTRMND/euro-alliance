import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// About › История as a journey (Trello #45): a milestone's optional sticker. The four seeded
// milestones get the stickers the frame gives them (766:627), found by their year and seeded
// title; an event the editors renamed, or added, stays without one (a dot on the line) until
// they choose. SQL only (docs/git-workflow.md: no Local API in a migration).

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_about_history_items_sticker" AS ENUM('key', 'diploma', 'medal', 'seedling');
  ALTER TABLE "about_history_items" ADD COLUMN "sticker" "enum_about_history_items_sticker";
  UPDATE "about_history_items" AS item
     SET "sticker" = seeded.sticker::"enum_about_history_items_sticker"
    FROM (VALUES
      ('1999', 'Начало в Пловдив', 'key'),
      ('2003', 'Лиценз от НАПОО', 'diploma'),
      ('2017', 'ISO 9001:2015', 'medal'),
      ('2025', 'Европейски проект', 'seedling')
    ) AS seeded(year, title, sticker)
   WHERE item."year" = seeded.year
     AND EXISTS (
       SELECT 1 FROM "about_history_items_locales" AS locale
        WHERE locale."_parent_id" = item."id" AND locale."title" = seeded.title
     );`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "about_history_items" DROP COLUMN "sticker";
  DROP TYPE "public"."enum_about_history_items_sticker";`)
}
