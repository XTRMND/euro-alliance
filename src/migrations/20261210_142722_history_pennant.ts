import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «История»: a fifth sticker a milestone can carry, the pennant (Trello #64, Figma 936:257). One
// more value in the stickers' list; nothing stored changes. A milestone gets it in the admin.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_about_history_items_sticker" ADD VALUE 'pennant';`)
}

// A milestone that carries the pennant must lose it before this runs.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "about_history_items" ALTER COLUMN "sticker" SET DATA TYPE text;
  DROP TYPE "public"."enum_about_history_items_sticker";
  CREATE TYPE "public"."enum_about_history_items_sticker" AS ENUM('key', 'diploma', 'medal', 'seedling');
  ALTER TABLE "about_history_items" ALTER COLUMN "sticker" SET DATA TYPE "public"."enum_about_history_items_sticker" USING "sticker"::"public"."enum_about_history_items_sticker";`)
}
