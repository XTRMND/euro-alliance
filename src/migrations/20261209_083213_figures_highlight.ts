import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// About › «в цифри» as a pinboard (Trello #42 v3, 750:486): its heading's highlighted word. A
// heading that still reads as seeded gets «цифри», as the frame has it. SQL only.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "about_locales" ADD COLUMN "figures_highlight" varchar;
  UPDATE "about_locales" SET "figures_highlight" = 'цифри'
   WHERE "figures_heading" = 'ЕВРО-АЛИАНС в цифри' AND "figures_highlight" IS NULL;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "about_locales" DROP COLUMN "figures_highlight";`)
}
