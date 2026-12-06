import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "about_standards_programmes_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "about_standards_programmes_tags_locales" (
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  ALTER TABLE "about_standards_groups_fields" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "about_standards_groups_fields_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "about_standards_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "about_standards_groups_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "about_standards_groups_fields" CASCADE;
  DROP TABLE "about_standards_groups_fields_locales" CASCADE;
  DROP TABLE "about_standards_groups" CASCADE;
  DROP TABLE "about_standards_groups_locales" CASCADE;
  ALTER TABLE "about_history_items" ADD COLUMN "image_id" integer;
  ALTER TABLE "about_locales" ADD COLUMN "history_highlight" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_highlight" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_groups_kicker" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_groups_figure" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_groups_figure_label" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_groups_caption" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_languages_title" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_languages_caption" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_centres_kicker" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_centres_figure" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_centres_figure_label" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_centres_caption" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_programmes_title" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_programmes_caption" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_licence_title" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_licence_caption" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_approach_title" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_approach_caption" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_payment_title" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_payment_caption" varchar;
  ALTER TABLE "about_standards_programmes_tags" ADD CONSTRAINT "about_standards_programmes_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_standards_programmes_tags_locales" ADD CONSTRAINT "about_standards_programmes_tags_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_standards_programmes_tags"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "about_standards_programmes_tags_order_idx" ON "about_standards_programmes_tags" USING btree ("_order");
  CREATE INDEX "about_standards_programmes_tags_parent_id_idx" ON "about_standards_programmes_tags" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "about_standards_programmes_tags_locales_locale_parent_id_uni" ON "about_standards_programmes_tags_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "about_standards_programmes_tags_locales_parent_id_idx" ON "about_standards_programmes_tags_locales" USING btree ("_parent_id");
  ALTER TABLE "about_history_items" ADD CONSTRAINT "about_history_items_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "about_history_items_image_idx" ON "about_history_items" USING btree ("image_id");
  ALTER TABLE "about_locales" DROP COLUMN "standards_stub_label";
  ALTER TABLE "about_locales" DROP COLUMN "standards_stub_title";
  ALTER TABLE "about_locales" DROP COLUMN "standards_stub_chip";
  ALTER TABLE "about_locales" DROP COLUMN "standards_stub_button_label";
  ALTER TABLE "about_locales" DROP COLUMN "standards_stub_note";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "about_standards_groups_fields" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "about_standards_groups_fields_locales" (
  	"label" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "about_standards_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "about_standards_groups_locales" (
  	"title" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  ALTER TABLE "about_standards_programmes_tags" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "about_standards_programmes_tags_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "about_standards_programmes_tags" CASCADE;
  DROP TABLE "about_standards_programmes_tags_locales" CASCADE;
  ALTER TABLE "about_history_items" DROP CONSTRAINT "about_history_items_image_id_media_id_fk";
  
  DROP INDEX "about_history_items_image_idx";
  ALTER TABLE "about_locales" ADD COLUMN "standards_stub_label" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_stub_title" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_stub_chip" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_stub_button_label" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "standards_stub_note" varchar;
  ALTER TABLE "about_standards_groups_fields" ADD CONSTRAINT "about_standards_groups_fields_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_standards_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_standards_groups_fields_locales" ADD CONSTRAINT "about_standards_groups_fields_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_standards_groups_fields"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_standards_groups" ADD CONSTRAINT "about_standards_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_standards_groups_locales" ADD CONSTRAINT "about_standards_groups_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_standards_groups"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "about_standards_groups_fields_order_idx" ON "about_standards_groups_fields" USING btree ("_order");
  CREATE INDEX "about_standards_groups_fields_parent_id_idx" ON "about_standards_groups_fields" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "about_standards_groups_fields_locales_locale_parent_id_uniqu" ON "about_standards_groups_fields_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "about_standards_groups_fields_locales_parent_id_idx" ON "about_standards_groups_fields_locales" USING btree ("_parent_id");
  CREATE INDEX "about_standards_groups_order_idx" ON "about_standards_groups" USING btree ("_order");
  CREATE INDEX "about_standards_groups_parent_id_idx" ON "about_standards_groups" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "about_standards_groups_locales_locale_parent_id_unique" ON "about_standards_groups_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "about_standards_groups_locales_parent_id_idx" ON "about_standards_groups_locales" USING btree ("_parent_id");
  ALTER TABLE "about_history_items" DROP COLUMN "image_id";
  ALTER TABLE "about_locales" DROP COLUMN "history_highlight";
  ALTER TABLE "about_locales" DROP COLUMN "standards_highlight";
  ALTER TABLE "about_locales" DROP COLUMN "standards_groups_kicker";
  ALTER TABLE "about_locales" DROP COLUMN "standards_groups_figure";
  ALTER TABLE "about_locales" DROP COLUMN "standards_groups_figure_label";
  ALTER TABLE "about_locales" DROP COLUMN "standards_groups_caption";
  ALTER TABLE "about_locales" DROP COLUMN "standards_languages_title";
  ALTER TABLE "about_locales" DROP COLUMN "standards_languages_caption";
  ALTER TABLE "about_locales" DROP COLUMN "standards_centres_kicker";
  ALTER TABLE "about_locales" DROP COLUMN "standards_centres_figure";
  ALTER TABLE "about_locales" DROP COLUMN "standards_centres_figure_label";
  ALTER TABLE "about_locales" DROP COLUMN "standards_centres_caption";
  ALTER TABLE "about_locales" DROP COLUMN "standards_programmes_title";
  ALTER TABLE "about_locales" DROP COLUMN "standards_programmes_caption";
  ALTER TABLE "about_locales" DROP COLUMN "standards_licence_title";
  ALTER TABLE "about_locales" DROP COLUMN "standards_licence_caption";
  ALTER TABLE "about_locales" DROP COLUMN "standards_approach_title";
  ALTER TABLE "about_locales" DROP COLUMN "standards_approach_caption";
  ALTER TABLE "about_locales" DROP COLUMN "standards_payment_title";
  ALTER TABLE "about_locales" DROP COLUMN "standards_payment_caption";`)
}
