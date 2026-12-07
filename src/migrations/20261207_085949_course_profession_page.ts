import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "courses_locales" ADD COLUMN "highlight" varchar;
  ALTER TABLE "_courses_v_locales" ADD COLUMN "version_highlight" varchar;
  ALTER TABLE "funded_projects_locales" ADD COLUMN "profession_page_price_note" varchar;
  ALTER TABLE "_funded_projects_v_locales" ADD COLUMN "version_profession_page_price_note" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "courses_locales" DROP COLUMN "highlight";
  ALTER TABLE "_courses_v_locales" DROP COLUMN "version_highlight";
  ALTER TABLE "funded_projects_locales" DROP COLUMN "profession_page_price_note";
  ALTER TABLE "_funded_projects_v_locales" DROP COLUMN "version_profession_page_price_note";`)
}
