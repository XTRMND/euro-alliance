import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The phone's menu shows the header's links (the user, 16.12.2026), so its own list, «Мобилно
// меню» in «Навигация», goes with what it held. The down brings the tables back empty: the old
// list isn't restored.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "navigation_menu_children" CASCADE;
  DROP TABLE "navigation_menu_children_locales" CASCADE;
  DROP TABLE "navigation_menu" CASCADE;
  DROP TABLE "navigation_menu_locales" CASCADE;
  DROP TYPE "public"."enum_navigation_menu_children_type";
  DROP TYPE "public"."enum_navigation_menu_children_page";
  DROP TYPE "public"."enum_navigation_menu_type";
  DROP TYPE "public"."enum_navigation_menu_page";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_navigation_menu_children_type" AS ENUM('page', 'program', 'course', 'custom');
  CREATE TYPE "public"."enum_navigation_menu_children_page" AS ENUM('home', 'courses', 'languageCourses', 'languagesStudents', 'languagesAdults', 'certificates', 'professions', 'vouchers', 'voucherInquiry', 'teachers', 'farmers', 'computerCourses', 'translations', 'sendDocument', 'levelTest', 'otherInquiry', 'news', 'about', 'aboutHistory', 'contact', 'privacy', 'cookies', 'vocationalCourses', 'about-standards', 'about-licences', 'about-documents', 'about-projects', 'contactPlovdiv', 'contactSofia', 'search');
  CREATE TYPE "public"."enum_navigation_menu_type" AS ENUM('page', 'program', 'course', 'custom');
  CREATE TYPE "public"."enum_navigation_menu_page" AS ENUM('home', 'courses', 'languageCourses', 'languagesStudents', 'languagesAdults', 'certificates', 'professions', 'vouchers', 'voucherInquiry', 'teachers', 'farmers', 'computerCourses', 'translations', 'sendDocument', 'levelTest', 'otherInquiry', 'news', 'about', 'aboutHistory', 'contact', 'privacy', 'cookies', 'vocationalCourses', 'about-standards', 'about-licences', 'about-documents', 'about-projects', 'contactPlovdiv', 'contactSofia', 'search');
  CREATE TABLE "navigation_menu_children" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_navigation_menu_children_type" DEFAULT 'page',
  	"page" "enum_navigation_menu_children_page",
  	"program_id" integer,
  	"anchor" varchar,
  	"course_id" integer,
  	"url" varchar
  );
  
  CREATE TABLE "navigation_menu_children_locales" (
  	"label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "navigation_menu" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_navigation_menu_type" DEFAULT 'page',
  	"page" "enum_navigation_menu_page",
  	"program_id" integer,
  	"anchor" varchar,
  	"course_id" integer,
  	"url" varchar
  );
  
  CREATE TABLE "navigation_menu_locales" (
  	"label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  ALTER TABLE "navigation_menu_children" ADD CONSTRAINT "navigation_menu_children_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "navigation_menu_children" ADD CONSTRAINT "navigation_menu_children_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "navigation_menu_children" ADD CONSTRAINT "navigation_menu_children_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation_menu"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "navigation_menu_children_locales" ADD CONSTRAINT "navigation_menu_children_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation_menu_children"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "navigation_menu" ADD CONSTRAINT "navigation_menu_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "navigation_menu" ADD CONSTRAINT "navigation_menu_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "navigation_menu" ADD CONSTRAINT "navigation_menu_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "navigation_menu_locales" ADD CONSTRAINT "navigation_menu_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."navigation_menu"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "navigation_menu_children_order_idx" ON "navigation_menu_children" USING btree ("_order");
  CREATE INDEX "navigation_menu_children_parent_id_idx" ON "navigation_menu_children" USING btree ("_parent_id");
  CREATE INDEX "navigation_menu_children_program_idx" ON "navigation_menu_children" USING btree ("program_id");
  CREATE INDEX "navigation_menu_children_course_idx" ON "navigation_menu_children" USING btree ("course_id");
  CREATE UNIQUE INDEX "navigation_menu_children_locales_locale_parent_id_unique" ON "navigation_menu_children_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "navigation_menu_children_locales_parent_id_idx" ON "navigation_menu_children_locales" USING btree ("_parent_id");
  CREATE INDEX "navigation_menu_order_idx" ON "navigation_menu" USING btree ("_order");
  CREATE INDEX "navigation_menu_parent_id_idx" ON "navigation_menu" USING btree ("_parent_id");
  CREATE INDEX "navigation_menu_program_idx" ON "navigation_menu" USING btree ("program_id");
  CREATE INDEX "navigation_menu_course_idx" ON "navigation_menu" USING btree ("course_id");
  CREATE UNIQUE INDEX "navigation_menu_locales_locale_parent_id_unique" ON "navigation_menu_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "navigation_menu_locales_parent_id_idx" ON "navigation_menu_locales" USING btree ("_parent_id");`)
}
