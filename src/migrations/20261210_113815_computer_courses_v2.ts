import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Компютърно обучение» v2 (Trello #56, Figma 895:1320).
//
// The schema: a «Стъпки» section's navy band «Обучение с ваучери» (`band`) becomes the steps in a
// browser window on paper (`window`): the value is renamed, so every section that had the band
// has the window. And the section's button may lead to another site («Адрес на друг сайт»,
// `callout_cta_url`).
//
// The data, for a database seeded before this version: on the computer programme, in its
// published row and in every version, the window's button «Обучение с ваучери» leads to the
// Employment Agency (the old site's link «Агенцията») in place of our Vouchers page, but only
// while it still reads as seeded (that label, to «Ваучери», no address yet). The sticker shelf
// and the hero's «Програмите» button stay in the database: the page just doesn't show them.
// SQL only (docs/git-workflow.md).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TYPE "public"."enum_programs_blocks_steps_layout" RENAME VALUE 'band' TO 'window';
  ALTER TYPE "public"."enum__programs_v_blocks_steps_layout" RENAME VALUE 'band' TO 'window';
  ALTER TABLE "programs_blocks_steps" ADD COLUMN "callout_cta_url" varchar;
  ALTER TABLE "_programs_v_blocks_steps" ADD COLUMN "callout_cta_url" varchar;`)
  await db.execute(sql`
  UPDATE "programs_blocks_steps" s
     SET "callout_cta_url" = 'https://www.az.government.bg/bg/', "callout_cta_destination" = NULL
    FROM "programs" p
   WHERE s."_parent_id" = p."id" AND p."type" = 'computer'
     AND s."layout" = 'window' AND s."callout_cta_destination" = 'vouchers'
     AND EXISTS (SELECT 1 FROM "programs_blocks_steps_locales" l
                  WHERE l."_parent_id" = s."id" AND l."callout_cta_label" = 'Обучение с ваучери');
  UPDATE "_programs_v_blocks_steps" s
     SET "callout_cta_url" = 'https://www.az.government.bg/bg/', "callout_cta_destination" = NULL
    FROM "_programs_v" v
   WHERE s."_parent_id" = v."id" AND v."version_type" = 'computer'
     AND s."layout" = 'window' AND s."callout_cta_destination" = 'vouchers'
     AND EXISTS (SELECT 1 FROM "_programs_v_blocks_steps_locales" l
                  WHERE l."_parent_id" = s."id" AND l."callout_cta_label" = 'Обучение с ваучери');`)
}

// Down brings the navy band's value back and drops the address; the button's old destination
// isn't restored.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "programs_blocks_steps" DROP COLUMN "callout_cta_url";
  ALTER TABLE "_programs_v_blocks_steps" DROP COLUMN "callout_cta_url";
  ALTER TYPE "public"."enum_programs_blocks_steps_layout" RENAME VALUE 'window' TO 'band';
  ALTER TYPE "public"."enum__programs_v_blocks_steps_layout" RENAME VALUE 'window' TO 'band';`)
}
