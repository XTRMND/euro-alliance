import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "funded_projects_figures" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "funded_projects_figures_locales" (
  	"value" varchar,
  	"label" varchar,
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_funded_projects_figures_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_funded_projects_figures_v_locales" (
  	"value" varchar,
  	"label" varchar,
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "professions_locales" ADD COLUMN "highlight" varchar;
  ALTER TABLE "_professions_v_locales" ADD COLUMN "version_highlight" varchar;
  ALTER TABLE "exams" ADD COLUMN "profession_id" integer;
  ALTER TABLE "_exams_v" ADD COLUMN "version_profession_id" integer;
  ALTER TABLE "funded_projects_locales" ADD COLUMN "profession_page_course_text" varchar;
  ALTER TABLE "_funded_projects_v_locales" ADD COLUMN "version_profession_page_course_text" varchar;
  ALTER TABLE "funded_projects_figures" ADD CONSTRAINT "funded_projects_figures_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."funded_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "funded_projects_figures_locales" ADD CONSTRAINT "funded_projects_figures_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."funded_projects_figures"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_funded_projects_figures_v" ADD CONSTRAINT "_funded_projects_figures_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_funded_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_funded_projects_figures_v_locales" ADD CONSTRAINT "_funded_projects_figures_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_funded_projects_figures_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "funded_projects_figures_order_idx" ON "funded_projects_figures" USING btree ("_order");
  CREATE INDEX "funded_projects_figures_parent_id_idx" ON "funded_projects_figures" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "funded_projects_figures_locales_locale_parent_id_unique" ON "funded_projects_figures_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "funded_projects_figures_locales_parent_id_idx" ON "funded_projects_figures_locales" USING btree ("_parent_id");
  CREATE INDEX "_funded_projects_figures_v_order_idx" ON "_funded_projects_figures_v" USING btree ("_order");
  CREATE INDEX "_funded_projects_figures_v_parent_id_idx" ON "_funded_projects_figures_v" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_funded_projects_figures_v_locales_locale_parent_id_unique" ON "_funded_projects_figures_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_funded_projects_figures_v_locales_parent_id_idx" ON "_funded_projects_figures_v_locales" USING btree ("_parent_id");
  ALTER TABLE "exams" ADD CONSTRAINT "exams_profession_id_professions_id_fk" FOREIGN KEY ("profession_id") REFERENCES "public"."professions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_exams_v" ADD CONSTRAINT "_exams_v_version_profession_id_professions_id_fk" FOREIGN KEY ("version_profession_id") REFERENCES "public"."professions"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "exams_profession_idx" ON "exams" USING btree ("profession_id");
  CREATE INDEX "_exams_v_version_version_profession_idx" ON "_exams_v" USING btree ("version_profession_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "funded_projects_figures" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "funded_projects_figures_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_funded_projects_figures_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_funded_projects_figures_v_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "funded_projects_figures" CASCADE;
  DROP TABLE "funded_projects_figures_locales" CASCADE;
  DROP TABLE "_funded_projects_figures_v" CASCADE;
  DROP TABLE "_funded_projects_figures_v_locales" CASCADE;
  ALTER TABLE "exams" DROP CONSTRAINT "exams_profession_id_professions_id_fk";
  
  ALTER TABLE "_exams_v" DROP CONSTRAINT "_exams_v_version_profession_id_professions_id_fk";
  
  DROP INDEX "exams_profession_idx";
  DROP INDEX "_exams_v_version_version_profession_idx";
  ALTER TABLE "professions_locales" DROP COLUMN "highlight";
  ALTER TABLE "_professions_v_locales" DROP COLUMN "version_highlight";
  ALTER TABLE "exams" DROP COLUMN "profession_id";
  ALTER TABLE "_exams_v" DROP COLUMN "version_profession_id";
  ALTER TABLE "funded_projects_locales" DROP COLUMN "profession_page_course_text";
  ALTER TABLE "_funded_projects_v_locales" DROP COLUMN "version_profession_page_course_text";`)
}
