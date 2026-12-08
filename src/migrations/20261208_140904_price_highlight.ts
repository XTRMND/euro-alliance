import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Цена по оферта» on Translations as the navy band (Trello #47, 800:513): the heading's
// highlighted word, «оферта», for a page seeded before the design had one. Only a heading that
// still reads as seeded and has no highlight; the published row and its versions. No schema
// change; SQL only (docs/git-workflow.md).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "programs_blocks_price_factors_locales" SET "highlight" = 'оферта'
    WHERE "heading" = 'Цена по оферта' AND ("highlight" IS NULL OR "highlight" = '');
   UPDATE "_programs_v_blocks_price_factors_locales" SET "highlight" = 'оферта'
    WHERE "heading" = 'Цена по оферта' AND ("highlight" IS NULL OR "highlight" = '');`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "programs_blocks_price_factors_locales" SET "highlight" = NULL
    WHERE "heading" = 'Цена по оферта' AND "highlight" = 'оферта';
   UPDATE "_programs_v_blocks_price_factors_locales" SET "highlight" = NULL
    WHERE "heading" = 'Цена по оферта' AND "highlight" = 'оферта';`)
}
