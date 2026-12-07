import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  // A profession's degrees were a list of values (I, II, III); they're rows now, with the whole
  // profession's hours, its document and who may take part. Payload's generated statements would
  // alter the old table in place, which fails on its rows: its values are set aside, the table is
  // made again and they come back as rows, in their order.
  await db.execute(sql`
  CREATE TABLE "_mig_professions_degrees" AS
    SELECT "parent_id", "order", "value"::text AS "degree" FROM "professions_degrees";
  CREATE TABLE "_mig_professions_v_degrees" AS
    SELECT "parent_id", "order", "value"::text AS "degree" FROM "_professions_v_version_degrees";
  DROP TABLE "professions_degrees" CASCADE;
  DROP TABLE "_professions_v_version_degrees" CASCADE;
  DROP TYPE "public"."enum_professions_degrees";
  DROP TYPE "public"."enum__professions_v_version_degrees";`)

  await db.execute(sql`
   CREATE TYPE "public"."enum_courses_scope" AS ENUM('whole', 'part');
  CREATE TYPE "public"."enum_courses_degree" AS ENUM('I', 'II', 'III', 'IV');
  CREATE TYPE "public"."enum__courses_v_version_scope" AS ENUM('whole', 'part');
  CREATE TYPE "public"."enum__courses_v_version_degree" AS ENUM('I', 'II', 'III', 'IV');
  CREATE TYPE "public"."enum_professions_degrees_degree" AS ENUM('I', 'II', 'III', 'IV');
  CREATE TYPE "public"."enum_professions_topic" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  CREATE TYPE "public"."enum__professions_v_version_degrees_degree" AS ENUM('I', 'II', 'III', 'IV');
  CREATE TYPE "public"."enum__professions_v_version_topic" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  CREATE TYPE "public"."enum_documents_sample_kind" AS ENUM('qualification', 'training', 'certificate');
  CREATE TYPE "public"."enum__documents_v_version_sample_kind" AS ENUM('qualification', 'training', 'certificate');
  CREATE TABLE "professions_degrees" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"degree" "enum_professions_degrees_degree",
  	"full_hours" numeric
  );
  
  CREATE TABLE "_professions_v_version_degrees" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"degree" "enum__professions_v_version_degrees_degree",
  	"full_hours" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "courses_subjects" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"hours" numeric
  );
  
  CREATE TABLE "courses_subjects_locales" (
  	"name" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_courses_v_version_subjects" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"hours" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_subjects_locales" (
  	"name" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "professions_degrees_entry_requirements" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "professions_degrees_entry_requirements_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "professions_degrees_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "professions_degrees_steps_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "professions_degrees_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "professions_degrees_benefits_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "professions_degrees_locales" (
  	"document" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "professions_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "professions_steps_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "professions_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "professions_benefits_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_professions_v_version_degrees_entry_requirements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_professions_v_version_degrees_entry_requirements_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_professions_v_version_degrees_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_professions_v_version_degrees_steps_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_professions_v_version_degrees_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_professions_v_version_degrees_benefits_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_professions_v_version_degrees_locales" (
  	"document" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_professions_v_version_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_professions_v_version_steps_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_professions_v_version_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_professions_v_version_benefits_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  
  
  ALTER TABLE "courses" ADD COLUMN "profession_id" integer;
  ALTER TABLE "courses" ADD COLUMN "scope" "enum_courses_scope";
  ALTER TABLE "courses" ADD COLUMN "degree" "enum_courses_degree";
  ALTER TABLE "courses" ADD COLUMN "funded_project_id" integer;
  ALTER TABLE "courses" ADD COLUMN "form_number" varchar;
  ALTER TABLE "courses" ADD COLUMN "hours_total" numeric;
  ALTER TABLE "courses" ADD COLUMN "hours_theory" numeric;
  ALTER TABLE "courses" ADD COLUMN "hours_practice" numeric;
  ALTER TABLE "courses" ADD COLUMN "hours_days" numeric;
  ALTER TABLE "courses_locales" ADD COLUMN "long_text" jsonb;
  ALTER TABLE "_courses_v" ADD COLUMN "version_profession_id" integer;
  ALTER TABLE "_courses_v" ADD COLUMN "version_scope" "enum__courses_v_version_scope";
  ALTER TABLE "_courses_v" ADD COLUMN "version_degree" "enum__courses_v_version_degree";
  ALTER TABLE "_courses_v" ADD COLUMN "version_funded_project_id" integer;
  ALTER TABLE "_courses_v" ADD COLUMN "version_form_number" varchar;
  ALTER TABLE "_courses_v" ADD COLUMN "version_hours_total" numeric;
  ALTER TABLE "_courses_v" ADD COLUMN "version_hours_theory" numeric;
  ALTER TABLE "_courses_v" ADD COLUMN "version_hours_practice" numeric;
  ALTER TABLE "_courses_v" ADD COLUMN "version_hours_days" numeric;
  ALTER TABLE "_courses_v_locales" ADD COLUMN "version_long_text" jsonb;
  ALTER TABLE "professions" ADD COLUMN "topic" "enum_professions_topic";
  ALTER TABLE "professions" ADD COLUMN "brochure_id" integer;
  ALTER TABLE "professions" ADD COLUMN "meta_image_id" integer;
  ALTER TABLE "professions_locales" ADD COLUMN "long_text" jsonb;
  ALTER TABLE "professions_locales" ADD COLUMN "slug" varchar;
  ALTER TABLE "professions_locales" ADD COLUMN "meta_title" varchar;
  ALTER TABLE "professions_locales" ADD COLUMN "meta_description" varchar;
  ALTER TABLE "_professions_v" ADD COLUMN "version_topic" "enum__professions_v_version_topic";
  ALTER TABLE "_professions_v" ADD COLUMN "version_brochure_id" integer;
  ALTER TABLE "_professions_v" ADD COLUMN "version_meta_image_id" integer;
  ALTER TABLE "_professions_v_locales" ADD COLUMN "version_long_text" jsonb;
  ALTER TABLE "_professions_v_locales" ADD COLUMN "version_slug" varchar;
  ALTER TABLE "_professions_v_locales" ADD COLUMN "version_meta_title" varchar;
  ALTER TABLE "_professions_v_locales" ADD COLUMN "version_meta_description" varchar;
  ALTER TABLE "documents" ADD COLUMN "sample_kind" "enum_documents_sample_kind";
  ALTER TABLE "_documents_v" ADD COLUMN "version_sample_kind" "enum__documents_v_version_sample_kind";
  ALTER TABLE "courses_subjects" ADD CONSTRAINT "courses_subjects_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_subjects_locales" ADD CONSTRAINT "courses_subjects_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_subjects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_subjects" ADD CONSTRAINT "_courses_v_version_subjects_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_subjects_locales" ADD CONSTRAINT "_courses_v_version_subjects_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_subjects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_degrees_entry_requirements" ADD CONSTRAINT "professions_degrees_entry_requirements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions_degrees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_degrees_entry_requirements_locales" ADD CONSTRAINT "professions_degrees_entry_requirements_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions_degrees_entry_requirements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_degrees_steps" ADD CONSTRAINT "professions_degrees_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions_degrees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_degrees_steps_locales" ADD CONSTRAINT "professions_degrees_steps_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions_degrees_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_degrees_benefits" ADD CONSTRAINT "professions_degrees_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions_degrees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_degrees_benefits_locales" ADD CONSTRAINT "professions_degrees_benefits_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions_degrees_benefits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_degrees_locales" ADD CONSTRAINT "professions_degrees_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions_degrees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_steps" ADD CONSTRAINT "professions_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_steps_locales" ADD CONSTRAINT "professions_steps_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_benefits" ADD CONSTRAINT "professions_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions_benefits_locales" ADD CONSTRAINT "professions_benefits_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions_benefits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_degrees_entry_requirements" ADD CONSTRAINT "_professions_v_version_degrees_entry_requirements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v_version_degrees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_degrees_entry_requirements_locales" ADD CONSTRAINT "_professions_v_version_degrees_entry_requirements_locales_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v_version_degrees_entry_requirements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_degrees_steps" ADD CONSTRAINT "_professions_v_version_degrees_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v_version_degrees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_degrees_steps_locales" ADD CONSTRAINT "_professions_v_version_degrees_steps_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v_version_degrees_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_degrees_benefits" ADD CONSTRAINT "_professions_v_version_degrees_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v_version_degrees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_degrees_benefits_locales" ADD CONSTRAINT "_professions_v_version_degrees_benefits_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v_version_degrees_benefits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_degrees_locales" ADD CONSTRAINT "_professions_v_version_degrees_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v_version_degrees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_steps" ADD CONSTRAINT "_professions_v_version_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_steps_locales" ADD CONSTRAINT "_professions_v_version_steps_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v_version_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_benefits" ADD CONSTRAINT "_professions_v_version_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_benefits_locales" ADD CONSTRAINT "_professions_v_version_benefits_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v_version_benefits"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "courses_subjects_order_idx" ON "courses_subjects" USING btree ("_order");
  CREATE INDEX "courses_subjects_parent_id_idx" ON "courses_subjects" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "courses_subjects_locales_locale_parent_id_unique" ON "courses_subjects_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_subjects_locales_parent_id_idx" ON "courses_subjects_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_subjects_order_idx" ON "_courses_v_version_subjects" USING btree ("_order");
  CREATE INDEX "_courses_v_version_subjects_parent_id_idx" ON "_courses_v_version_subjects" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_courses_v_version_subjects_locales_locale_parent_id_unique" ON "_courses_v_version_subjects_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_subjects_locales_parent_id_idx" ON "_courses_v_version_subjects_locales" USING btree ("_parent_id");
  CREATE INDEX "professions_degrees_entry_requirements_order_idx" ON "professions_degrees_entry_requirements" USING btree ("_order");
  CREATE INDEX "professions_degrees_entry_requirements_parent_id_idx" ON "professions_degrees_entry_requirements" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "professions_degrees_entry_requirements_locales_locale_parent" ON "professions_degrees_entry_requirements_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "professions_degrees_entry_requirements_locales_parent_id_idx" ON "professions_degrees_entry_requirements_locales" USING btree ("_parent_id");
  CREATE INDEX "professions_degrees_steps_order_idx" ON "professions_degrees_steps" USING btree ("_order");
  CREATE INDEX "professions_degrees_steps_parent_id_idx" ON "professions_degrees_steps" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "professions_degrees_steps_locales_locale_parent_id_unique" ON "professions_degrees_steps_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "professions_degrees_steps_locales_parent_id_idx" ON "professions_degrees_steps_locales" USING btree ("_parent_id");
  CREATE INDEX "professions_degrees_benefits_order_idx" ON "professions_degrees_benefits" USING btree ("_order");
  CREATE INDEX "professions_degrees_benefits_parent_id_idx" ON "professions_degrees_benefits" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "professions_degrees_benefits_locales_locale_parent_id_unique" ON "professions_degrees_benefits_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "professions_degrees_benefits_locales_parent_id_idx" ON "professions_degrees_benefits_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "professions_degrees_locales_locale_parent_id_unique" ON "professions_degrees_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "professions_degrees_locales_parent_id_idx" ON "professions_degrees_locales" USING btree ("_parent_id");
  CREATE INDEX "professions_steps_order_idx" ON "professions_steps" USING btree ("_order");
  CREATE INDEX "professions_steps_parent_id_idx" ON "professions_steps" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "professions_steps_locales_locale_parent_id_unique" ON "professions_steps_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "professions_steps_locales_parent_id_idx" ON "professions_steps_locales" USING btree ("_parent_id");
  CREATE INDEX "professions_benefits_order_idx" ON "professions_benefits" USING btree ("_order");
  CREATE INDEX "professions_benefits_parent_id_idx" ON "professions_benefits" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "professions_benefits_locales_locale_parent_id_unique" ON "professions_benefits_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "professions_benefits_locales_parent_id_idx" ON "professions_benefits_locales" USING btree ("_parent_id");
  CREATE INDEX "_professions_v_version_degrees_entry_requirements_order_idx" ON "_professions_v_version_degrees_entry_requirements" USING btree ("_order");
  CREATE INDEX "_professions_v_version_degrees_entry_requirements_parent_id_idx" ON "_professions_v_version_degrees_entry_requirements" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_professions_v_version_degrees_entry_requirements_locales_lo" ON "_professions_v_version_degrees_entry_requirements_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_professions_v_version_degrees_entry_requirements_locale_idx" ON "_professions_v_version_degrees_entry_requirements_locales" USING btree ("_parent_id");
  CREATE INDEX "_professions_v_version_degrees_steps_order_idx" ON "_professions_v_version_degrees_steps" USING btree ("_order");
  CREATE INDEX "_professions_v_version_degrees_steps_parent_id_idx" ON "_professions_v_version_degrees_steps" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_professions_v_version_degrees_steps_locales_locale_parent_i" ON "_professions_v_version_degrees_steps_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_professions_v_version_degrees_steps_locales_parent_id_idx" ON "_professions_v_version_degrees_steps_locales" USING btree ("_parent_id");
  CREATE INDEX "_professions_v_version_degrees_benefits_order_idx" ON "_professions_v_version_degrees_benefits" USING btree ("_order");
  CREATE INDEX "_professions_v_version_degrees_benefits_parent_id_idx" ON "_professions_v_version_degrees_benefits" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_professions_v_version_degrees_benefits_locales_locale_paren" ON "_professions_v_version_degrees_benefits_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_professions_v_version_degrees_benefits_locales_parent_i_idx" ON "_professions_v_version_degrees_benefits_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_professions_v_version_degrees_locales_locale_parent_id_uniq" ON "_professions_v_version_degrees_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_professions_v_version_degrees_locales_parent_id_idx" ON "_professions_v_version_degrees_locales" USING btree ("_parent_id");
  CREATE INDEX "_professions_v_version_steps_order_idx" ON "_professions_v_version_steps" USING btree ("_order");
  CREATE INDEX "_professions_v_version_steps_parent_id_idx" ON "_professions_v_version_steps" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_professions_v_version_steps_locales_locale_parent_id_unique" ON "_professions_v_version_steps_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_professions_v_version_steps_locales_parent_id_idx" ON "_professions_v_version_steps_locales" USING btree ("_parent_id");
  CREATE INDEX "_professions_v_version_benefits_order_idx" ON "_professions_v_version_benefits" USING btree ("_order");
  CREATE INDEX "_professions_v_version_benefits_parent_id_idx" ON "_professions_v_version_benefits" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_professions_v_version_benefits_locales_locale_parent_id_uni" ON "_professions_v_version_benefits_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_professions_v_version_benefits_locales_parent_id_idx" ON "_professions_v_version_benefits_locales" USING btree ("_parent_id");
  ALTER TABLE "courses" ADD CONSTRAINT "courses_profession_id_professions_id_fk" FOREIGN KEY ("profession_id") REFERENCES "public"."professions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses" ADD CONSTRAINT "courses_funded_project_id_funded_projects_id_fk" FOREIGN KEY ("funded_project_id") REFERENCES "public"."funded_projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v" ADD CONSTRAINT "_courses_v_version_profession_id_professions_id_fk" FOREIGN KEY ("version_profession_id") REFERENCES "public"."professions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v" ADD CONSTRAINT "_courses_v_version_funded_project_id_funded_projects_id_fk" FOREIGN KEY ("version_funded_project_id") REFERENCES "public"."funded_projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "professions_degrees" ADD CONSTRAINT "professions_degrees_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."professions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "professions" ADD CONSTRAINT "professions_brochure_id_files_id_fk" FOREIGN KEY ("brochure_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "professions" ADD CONSTRAINT "professions_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_professions_v_version_degrees" ADD CONSTRAINT "_professions_v_version_degrees_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_professions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v" ADD CONSTRAINT "_professions_v_version_brochure_id_files_id_fk" FOREIGN KEY ("version_brochure_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_professions_v" ADD CONSTRAINT "_professions_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "courses_profession_idx" ON "courses" USING btree ("profession_id");
  CREATE INDEX "courses_funded_project_idx" ON "courses" USING btree ("funded_project_id");
  CREATE INDEX "_courses_v_version_version_profession_idx" ON "_courses_v" USING btree ("version_profession_id");
  CREATE INDEX "_courses_v_version_version_funded_project_idx" ON "_courses_v" USING btree ("version_funded_project_id");
  CREATE INDEX "professions_degrees_parent_id_idx" ON "professions_degrees" USING btree ("_parent_id");
  CREATE INDEX "professions_brochure_idx" ON "professions" USING btree ("brochure_id");
  CREATE INDEX "professions_meta_meta_image_idx" ON "professions" USING btree ("meta_image_id");
  CREATE UNIQUE INDEX "professions_slug_idx" ON "professions_locales" USING btree ("slug","_locale");
  CREATE INDEX "_professions_v_version_degrees_parent_id_idx" ON "_professions_v_version_degrees" USING btree ("_parent_id");
  CREATE INDEX "_professions_v_version_version_brochure_idx" ON "_professions_v" USING btree ("version_brochure_id");
  CREATE INDEX "_professions_v_version_meta_version_meta_image_idx" ON "_professions_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_professions_v_version_version_slug_idx" ON "_professions_v_locales" USING btree ("version_slug","_locale");
  CREATE INDEX "professions_degrees_order_idx" ON "professions_degrees" USING btree ("_order");
  CREATE INDEX "_professions_v_version_degrees_order_idx" ON "_professions_v_version_degrees" USING btree ("_order");
`)

  await db.execute(sql`
  INSERT INTO "professions_degrees" ("_order", "_parent_id", "id", "degree")
    SELECT "order", "parent_id", substr(md5(random()::text || clock_timestamp()::text), 1, 24),
      "degree"::"enum_professions_degrees_degree"
    FROM "_mig_professions_degrees" WHERE "degree" IS NOT NULL;
  INSERT INTO "_professions_v_version_degrees" ("_order", "_parent_id", "degree", "_uuid")
    SELECT "order", "parent_id", "degree"::"enum__professions_v_version_degrees_degree",
      substr(md5(random()::text || clock_timestamp()::text), 1, 24)
    FROM "_mig_professions_v_degrees" WHERE "degree" IS NOT NULL;
  DROP TABLE "_mig_professions_degrees";
  DROP TABLE "_mig_professions_v_degrees";`)

  // Each profession's address and sticker come from its course of the old site (the import made
  // one per profession: «Хотелиерство» twice, told apart by the code in the slug), so its page
  // (Trello #27, part 2) answers at the address that course had.
  await db.execute(sql`
  CREATE TABLE "_mig_profession_courses" AS
    SELECT DISTINCT ON (p."id") p."id" AS "profession", cl."slug", c."topic"::text AS "topic"
    FROM "professions" p
    JOIN "professions_locales" pl ON pl."_parent_id" = p."id" AND pl."_locale" = 'bg'
    JOIN "courses" c ON c."category" = 'vocational'
    JOIN "courses_locales" cl ON cl."_parent_id" = c."id" AND cl."_locale" = 'bg'
    WHERE cl."slug" LIKE '%-' || p."code"
      OR (cl."title" = pl."name" AND (
        SELECT count(*) FROM "professions_locales" o WHERE o."_locale" = 'bg' AND o."name" = pl."name"
      ) = 1)
    ORDER BY p."id", (cl."slug" LIKE '%-' || p."code") DESC, c."id";
  UPDATE "professions" p SET "topic" = m."topic"::"enum_professions_topic"
    FROM "_mig_profession_courses" m
    WHERE p."id" = m."profession" AND p."topic" IS NULL AND m."topic" IS NOT NULL;
  UPDATE "_professions_v" v SET "version_topic" = m."topic"::"enum__professions_v_version_topic"
    FROM "_mig_profession_courses" m
    WHERE v."parent_id" = m."profession" AND v."version_topic" IS NULL AND m."topic" IS NOT NULL;
  UPDATE "professions_locales" pl SET "slug" = m."slug"
    FROM "_mig_profession_courses" m
    WHERE pl."_parent_id" = m."profession" AND pl."_locale" = 'bg' AND pl."slug" IS NULL
      AND m."slug" IS NOT NULL;
  UPDATE "_professions_v_locales" vl SET "version_slug" = m."slug"
    FROM "_professions_v" v, "_mig_profession_courses" m
    WHERE vl."_parent_id" = v."id" AND v."parent_id" = m."profession" AND vl."_locale" = 'bg'
      AND vl."version_slug" IS NULL AND m."slug" IS NOT NULL;
  DROP TABLE "_mig_profession_courses";`)

  // The three sample documents of «Документи и лицензи» say which document they show.
  await db.execute(sql`
  UPDATE "documents" d SET "sample_kind" = k."kind"::"enum_documents_sample_kind"
    FROM "documents_locales" dl,
      (VALUES ('Свидетелство%', 'qualification'), ('Удостоверение%', 'training'),
        ('Сертификат%', 'certificate')) AS k ("title", "kind")
    WHERE dl."_parent_id" = d."id" AND dl."_locale" = 'bg' AND d."type" = 'sample'
      AND d."sample_kind" IS NULL AND dl."title" LIKE k."title";
  UPDATE "_documents_v" v SET "version_sample_kind" = k."kind"::"enum__documents_v_version_sample_kind"
    FROM "_documents_v_locales" vl,
      (VALUES ('Свидетелство%', 'qualification'), ('Удостоверение%', 'training'),
        ('Сертификат%', 'certificate')) AS k ("title", "kind")
    WHERE vl."_parent_id" = v."id" AND vl."_locale" = 'bg' AND v."version_type" = 'sample'
      AND v."version_sample_kind" IS NULL AND vl."version_title" LIKE k."title";`)

  // The farmers' two courses are a part of «Агроекология и растителна защита» (081105), II
  // степен, under the farmers' project (the brochure, Trello #27). Only where nothing is set.
  await db.execute(sql`
  UPDATE "courses" c SET "profession_id" = p."id", "degree" = 'II', "scope" = 'part',
      "funded_project_id" = coalesce(c."funded_project_id", (
        SELECT f."id" FROM "funded_projects" f
        JOIN "funded_projects_locales" fl ON fl."_parent_id" = f."id" AND fl."_locale" = 'bg'
        WHERE fl."title" = 'Повишаване знанията на земеделски стопани чрез професионални обучения'
        ORDER BY f."id" LIMIT 1))
    FROM "professions" p
    WHERE p."code" = '081105' AND c."category" = 'farmers' AND c."profession_id" IS NULL
      AND EXISTS (SELECT 1 FROM "professions_degrees" d WHERE d."_parent_id" = p."id" AND d."degree" = 'II');
  UPDATE "_courses_v" v SET "version_profession_id" = c."profession_id",
      "version_degree" = c."degree"::text::"enum__courses_v_version_degree",
      "version_scope" = c."scope"::text::"enum__courses_v_version_scope",
      "version_funded_project_id" = c."funded_project_id"
    FROM "courses" c
    WHERE v."parent_id" = c."id" AND c."category" = 'farmers' AND c."profession_id" IS NOT NULL
      AND v."version_profession_id" IS NULL;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // The degrees go back to a list of values. A IV степен has no value there and is lost, with the
  // rows' hours, documents and conditions, and everything else this migration added.
  await db.execute(sql`
  CREATE TABLE "_mig_professions_degrees" AS
    SELECT "_parent_id" AS "parent_id", "_order" AS "order", "degree"::text AS "degree"
    FROM "professions_degrees" WHERE "degree" IN ('I', 'II', 'III');
  CREATE TABLE "_mig_professions_v_degrees" AS
    SELECT "_parent_id" AS "parent_id", "_order" AS "order", "degree"::text AS "degree"
    FROM "_professions_v_version_degrees" WHERE "degree" IN ('I', 'II', 'III');`)

  await db.execute(sql`
   CREATE TYPE "public"."enum_professions_degrees" AS ENUM('I', 'II', 'III');
  CREATE TYPE "public"."enum__professions_v_version_degrees" AS ENUM('I', 'II', 'III');
  ALTER TABLE "courses_subjects" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_subjects_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_subjects" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_subjects_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_degrees_entry_requirements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_degrees_entry_requirements_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_degrees_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_degrees_steps_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_degrees_benefits" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_degrees_benefits_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_degrees_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_steps_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_benefits" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "professions_benefits_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_degrees_entry_requirements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_degrees_entry_requirements_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_degrees_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_degrees_steps_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_degrees_benefits" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_degrees_benefits_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_degrees_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_steps_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_benefits" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_professions_v_version_benefits_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "courses_subjects" CASCADE;
  DROP TABLE "courses_subjects_locales" CASCADE;
  DROP TABLE "_courses_v_version_subjects" CASCADE;
  DROP TABLE "_courses_v_version_subjects_locales" CASCADE;
  DROP TABLE "professions_degrees_entry_requirements" CASCADE;
  DROP TABLE "professions_degrees_entry_requirements_locales" CASCADE;
  DROP TABLE "professions_degrees_steps" CASCADE;
  DROP TABLE "professions_degrees_steps_locales" CASCADE;
  DROP TABLE "professions_degrees_benefits" CASCADE;
  DROP TABLE "professions_degrees_benefits_locales" CASCADE;
  DROP TABLE "professions_degrees_locales" CASCADE;
  DROP TABLE "professions_steps" CASCADE;
  DROP TABLE "professions_steps_locales" CASCADE;
  DROP TABLE "professions_benefits" CASCADE;
  DROP TABLE "professions_benefits_locales" CASCADE;
  DROP TABLE "_professions_v_version_degrees_entry_requirements" CASCADE;
  DROP TABLE "_professions_v_version_degrees_entry_requirements_locales" CASCADE;
  DROP TABLE "_professions_v_version_degrees_steps" CASCADE;
  DROP TABLE "_professions_v_version_degrees_steps_locales" CASCADE;
  DROP TABLE "_professions_v_version_degrees_benefits" CASCADE;
  DROP TABLE "_professions_v_version_degrees_benefits_locales" CASCADE;
  DROP TABLE "_professions_v_version_degrees_locales" CASCADE;
  DROP TABLE "_professions_v_version_steps" CASCADE;
  DROP TABLE "_professions_v_version_steps_locales" CASCADE;
  DROP TABLE "_professions_v_version_benefits" CASCADE;
  DROP TABLE "_professions_v_version_benefits_locales" CASCADE;
  ALTER TABLE "courses" DROP CONSTRAINT "courses_profession_id_professions_id_fk";
  
  ALTER TABLE "courses" DROP CONSTRAINT "courses_funded_project_id_funded_projects_id_fk";
  
  ALTER TABLE "_courses_v" DROP CONSTRAINT "_courses_v_version_profession_id_professions_id_fk";
  
  ALTER TABLE "_courses_v" DROP CONSTRAINT "_courses_v_version_funded_project_id_funded_projects_id_fk";
  
  
  ALTER TABLE "professions" DROP CONSTRAINT "professions_brochure_id_files_id_fk";
  
  ALTER TABLE "professions" DROP CONSTRAINT "professions_meta_image_id_media_id_fk";
  
  
  ALTER TABLE "_professions_v" DROP CONSTRAINT "_professions_v_version_brochure_id_files_id_fk";
  
  ALTER TABLE "_professions_v" DROP CONSTRAINT "_professions_v_version_meta_image_id_media_id_fk";
  
  DROP INDEX "courses_profession_idx";
  DROP INDEX "courses_funded_project_idx";
  DROP INDEX "_courses_v_version_version_profession_idx";
  DROP INDEX "_courses_v_version_version_funded_project_idx";
  DROP INDEX "professions_brochure_idx";
  DROP INDEX "professions_meta_meta_image_idx";
  DROP INDEX "professions_slug_idx";
  DROP INDEX "_professions_v_version_version_brochure_idx";
  DROP INDEX "_professions_v_version_meta_version_meta_image_idx";
  DROP INDEX "_professions_v_version_version_slug_idx";
  DROP TABLE "professions_degrees" CASCADE;
  DROP TABLE "_professions_v_version_degrees" CASCADE;
  CREATE TABLE "professions_degrees" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_professions_degrees",
  	"id" serial PRIMARY KEY NOT NULL
  );
  CREATE TABLE "_professions_v_version_degrees" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__professions_v_version_degrees",
  	"id" serial PRIMARY KEY NOT NULL
  );
  ALTER TABLE "professions_degrees" ADD CONSTRAINT "professions_degrees_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."professions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_professions_v_version_degrees" ADD CONSTRAINT "_professions_v_version_degrees_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_professions_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "professions_degrees_parent_idx" ON "professions_degrees" USING btree ("parent_id");
  CREATE INDEX "_professions_v_version_degrees_parent_idx" ON "_professions_v_version_degrees" USING btree ("parent_id");
  CREATE INDEX "professions_degrees_order_idx" ON "professions_degrees" USING btree ("order");
  CREATE INDEX "_professions_v_version_degrees_order_idx" ON "_professions_v_version_degrees" USING btree ("order");
  ALTER TABLE "courses" DROP COLUMN "profession_id";
  ALTER TABLE "courses" DROP COLUMN "scope";
  ALTER TABLE "courses" DROP COLUMN "degree";
  ALTER TABLE "courses" DROP COLUMN "funded_project_id";
  ALTER TABLE "courses" DROP COLUMN "form_number";
  ALTER TABLE "courses" DROP COLUMN "hours_total";
  ALTER TABLE "courses" DROP COLUMN "hours_theory";
  ALTER TABLE "courses" DROP COLUMN "hours_practice";
  ALTER TABLE "courses" DROP COLUMN "hours_days";
  ALTER TABLE "courses_locales" DROP COLUMN "long_text";
  ALTER TABLE "_courses_v" DROP COLUMN "version_profession_id";
  ALTER TABLE "_courses_v" DROP COLUMN "version_scope";
  ALTER TABLE "_courses_v" DROP COLUMN "version_degree";
  ALTER TABLE "_courses_v" DROP COLUMN "version_funded_project_id";
  ALTER TABLE "_courses_v" DROP COLUMN "version_form_number";
  ALTER TABLE "_courses_v" DROP COLUMN "version_hours_total";
  ALTER TABLE "_courses_v" DROP COLUMN "version_hours_theory";
  ALTER TABLE "_courses_v" DROP COLUMN "version_hours_practice";
  ALTER TABLE "_courses_v" DROP COLUMN "version_hours_days";
  ALTER TABLE "_courses_v_locales" DROP COLUMN "version_long_text";
  ALTER TABLE "professions" DROP COLUMN "topic";
  ALTER TABLE "professions" DROP COLUMN "brochure_id";
  ALTER TABLE "professions" DROP COLUMN "meta_image_id";
  ALTER TABLE "professions_locales" DROP COLUMN "long_text";
  ALTER TABLE "professions_locales" DROP COLUMN "slug";
  ALTER TABLE "professions_locales" DROP COLUMN "meta_title";
  ALTER TABLE "professions_locales" DROP COLUMN "meta_description";
  ALTER TABLE "_professions_v" DROP COLUMN "version_topic";
  ALTER TABLE "_professions_v" DROP COLUMN "version_brochure_id";
  ALTER TABLE "_professions_v" DROP COLUMN "version_meta_image_id";
  ALTER TABLE "_professions_v_locales" DROP COLUMN "version_long_text";
  ALTER TABLE "_professions_v_locales" DROP COLUMN "version_slug";
  ALTER TABLE "_professions_v_locales" DROP COLUMN "version_meta_title";
  ALTER TABLE "_professions_v_locales" DROP COLUMN "version_meta_description";
  ALTER TABLE "documents" DROP COLUMN "sample_kind";
  ALTER TABLE "_documents_v" DROP COLUMN "version_sample_kind";
  DROP TYPE "public"."enum_courses_scope";
  DROP TYPE "public"."enum_courses_degree";
  DROP TYPE "public"."enum__courses_v_version_scope";
  DROP TYPE "public"."enum__courses_v_version_degree";
  DROP TYPE "public"."enum_professions_degrees_degree";
  DROP TYPE "public"."enum_professions_topic";
  DROP TYPE "public"."enum__professions_v_version_degrees_degree";
  DROP TYPE "public"."enum__professions_v_version_topic";
  DROP TYPE "public"."enum_documents_sample_kind";
  DROP TYPE "public"."enum__documents_v_version_sample_kind";`)

  await db.execute(sql`
  INSERT INTO "professions_degrees" ("order", "parent_id", "value")
    SELECT "order", "parent_id", "degree"::"enum_professions_degrees" FROM "_mig_professions_degrees";
  INSERT INTO "_professions_v_version_degrees" ("order", "parent_id", "value")
    SELECT "order", "parent_id", "degree"::"enum__professions_v_version_degrees"
    FROM "_mig_professions_v_degrees";
  DROP TABLE "_mig_professions_degrees";
  DROP TABLE "_mig_professions_v_degrees";`)
}
