import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Trello #35: the About page loses its e-learning section and «Екип». The e-learning tab goes from
// the `about` global with its content (the seeded text is in git); «Екип» stays in the global and
// the `team` collection, only off the page. The navigation's fixed pages lose «За нас: екип» and
// «За нас: електронно обучение»: a link that picked one goes to the About page instead. The down
// brings the columns and the options back, empty.

const links = [
  'navigation_header_left',
  'navigation_header_left_children',
  'navigation_header_right',
  'navigation_header_right_children',
  'navigation_menu',
  'navigation_menu_children',
  'navigation_footer_links',
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const table of links)
    await db.execute(
      sql.raw(
        `UPDATE "${table}" SET "page" = 'about' WHERE "page" IN ('about-team', 'about-elearning')`,
      ),
    )
  await db.execute(sql`
   DROP TABLE "about_elearning_benefits" CASCADE;
  DROP TABLE "about_elearning_benefits_locales" CASCADE;
  DROP TABLE "about_elearning_platforms" CASCADE;
  ALTER TABLE "navigation_header_left_children" ALTER COLUMN "page" SET DATA TYPE text;
  DROP TYPE "public"."enum_navigation_header_left_children_page";
  CREATE TYPE "public"."enum_navigation_header_left_children_page" AS ENUM('home', 'courses', 'languageCourses', 'languagesStudents', 'languagesAdults', 'certificates', 'professions', 'vouchers', 'voucherInquiry', 'teachers', 'farmers', 'computerCourses', 'translations', 'sendDocument', 'levelTest', 'otherInquiry', 'news', 'about', 'aboutHistory', 'contact', 'privacy', 'cookies', 'vocationalCourses', 'about-standards', 'about-licences', 'about-documents', 'about-projects', 'contactPlovdiv', 'contactSofia', 'search');
  ALTER TABLE "navigation_header_left_children" ALTER COLUMN "page" SET DATA TYPE "public"."enum_navigation_header_left_children_page" USING "page"::"public"."enum_navigation_header_left_children_page";
  ALTER TABLE "navigation_header_left" ALTER COLUMN "page" SET DATA TYPE text;
  DROP TYPE "public"."enum_navigation_header_left_page";
  CREATE TYPE "public"."enum_navigation_header_left_page" AS ENUM('home', 'courses', 'languageCourses', 'languagesStudents', 'languagesAdults', 'certificates', 'professions', 'vouchers', 'voucherInquiry', 'teachers', 'farmers', 'computerCourses', 'translations', 'sendDocument', 'levelTest', 'otherInquiry', 'news', 'about', 'aboutHistory', 'contact', 'privacy', 'cookies', 'vocationalCourses', 'about-standards', 'about-licences', 'about-documents', 'about-projects', 'contactPlovdiv', 'contactSofia', 'search');
  ALTER TABLE "navigation_header_left" ALTER COLUMN "page" SET DATA TYPE "public"."enum_navigation_header_left_page" USING "page"::"public"."enum_navigation_header_left_page";
  ALTER TABLE "navigation_header_right_children" ALTER COLUMN "page" SET DATA TYPE text;
  DROP TYPE "public"."enum_navigation_header_right_children_page";
  CREATE TYPE "public"."enum_navigation_header_right_children_page" AS ENUM('home', 'courses', 'languageCourses', 'languagesStudents', 'languagesAdults', 'certificates', 'professions', 'vouchers', 'voucherInquiry', 'teachers', 'farmers', 'computerCourses', 'translations', 'sendDocument', 'levelTest', 'otherInquiry', 'news', 'about', 'aboutHistory', 'contact', 'privacy', 'cookies', 'vocationalCourses', 'about-standards', 'about-licences', 'about-documents', 'about-projects', 'contactPlovdiv', 'contactSofia', 'search');
  ALTER TABLE "navigation_header_right_children" ALTER COLUMN "page" SET DATA TYPE "public"."enum_navigation_header_right_children_page" USING "page"::"public"."enum_navigation_header_right_children_page";
  ALTER TABLE "navigation_header_right" ALTER COLUMN "page" SET DATA TYPE text;
  DROP TYPE "public"."enum_navigation_header_right_page";
  CREATE TYPE "public"."enum_navigation_header_right_page" AS ENUM('home', 'courses', 'languageCourses', 'languagesStudents', 'languagesAdults', 'certificates', 'professions', 'vouchers', 'voucherInquiry', 'teachers', 'farmers', 'computerCourses', 'translations', 'sendDocument', 'levelTest', 'otherInquiry', 'news', 'about', 'aboutHistory', 'contact', 'privacy', 'cookies', 'vocationalCourses', 'about-standards', 'about-licences', 'about-documents', 'about-projects', 'contactPlovdiv', 'contactSofia', 'search');
  ALTER TABLE "navigation_header_right" ALTER COLUMN "page" SET DATA TYPE "public"."enum_navigation_header_right_page" USING "page"::"public"."enum_navigation_header_right_page";
  ALTER TABLE "navigation_menu_children" ALTER COLUMN "page" SET DATA TYPE text;
  DROP TYPE "public"."enum_navigation_menu_children_page";
  CREATE TYPE "public"."enum_navigation_menu_children_page" AS ENUM('home', 'courses', 'languageCourses', 'languagesStudents', 'languagesAdults', 'certificates', 'professions', 'vouchers', 'voucherInquiry', 'teachers', 'farmers', 'computerCourses', 'translations', 'sendDocument', 'levelTest', 'otherInquiry', 'news', 'about', 'aboutHistory', 'contact', 'privacy', 'cookies', 'vocationalCourses', 'about-standards', 'about-licences', 'about-documents', 'about-projects', 'contactPlovdiv', 'contactSofia', 'search');
  ALTER TABLE "navigation_menu_children" ALTER COLUMN "page" SET DATA TYPE "public"."enum_navigation_menu_children_page" USING "page"::"public"."enum_navigation_menu_children_page";
  ALTER TABLE "navigation_menu" ALTER COLUMN "page" SET DATA TYPE text;
  DROP TYPE "public"."enum_navigation_menu_page";
  CREATE TYPE "public"."enum_navigation_menu_page" AS ENUM('home', 'courses', 'languageCourses', 'languagesStudents', 'languagesAdults', 'certificates', 'professions', 'vouchers', 'voucherInquiry', 'teachers', 'farmers', 'computerCourses', 'translations', 'sendDocument', 'levelTest', 'otherInquiry', 'news', 'about', 'aboutHistory', 'contact', 'privacy', 'cookies', 'vocationalCourses', 'about-standards', 'about-licences', 'about-documents', 'about-projects', 'contactPlovdiv', 'contactSofia', 'search');
  ALTER TABLE "navigation_menu" ALTER COLUMN "page" SET DATA TYPE "public"."enum_navigation_menu_page" USING "page"::"public"."enum_navigation_menu_page";
  ALTER TABLE "navigation_footer_links" ALTER COLUMN "page" SET DATA TYPE text;
  DROP TYPE "public"."enum_navigation_footer_links_page";
  CREATE TYPE "public"."enum_navigation_footer_links_page" AS ENUM('home', 'courses', 'languageCourses', 'languagesStudents', 'languagesAdults', 'certificates', 'professions', 'vouchers', 'voucherInquiry', 'teachers', 'farmers', 'computerCourses', 'translations', 'sendDocument', 'levelTest', 'otherInquiry', 'news', 'about', 'aboutHistory', 'contact', 'privacy', 'cookies', 'vocationalCourses', 'about-standards', 'about-licences', 'about-documents', 'about-projects', 'contactPlovdiv', 'contactSofia', 'search');
  ALTER TABLE "navigation_footer_links" ALTER COLUMN "page" SET DATA TYPE "public"."enum_navigation_footer_links_page" USING "page"::"public"."enum_navigation_footer_links_page";
  ALTER TABLE "about_locales" DROP COLUMN "elearning_kicker";
  ALTER TABLE "about_locales" DROP COLUMN "elearning_heading";
  ALTER TABLE "about_locales" DROP COLUMN "elearning_lead";
  ALTER TABLE "about_locales" DROP COLUMN "elearning_platforms_title";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_navigation_header_left_children_page" ADD VALUE 'about-team' BEFORE 'about-standards';
  ALTER TYPE "public"."enum_navigation_header_left_children_page" ADD VALUE 'about-elearning' BEFORE 'contactPlovdiv';
  ALTER TYPE "public"."enum_navigation_header_left_page" ADD VALUE 'about-team' BEFORE 'about-standards';
  ALTER TYPE "public"."enum_navigation_header_left_page" ADD VALUE 'about-elearning' BEFORE 'contactPlovdiv';
  ALTER TYPE "public"."enum_navigation_header_right_children_page" ADD VALUE 'about-team' BEFORE 'about-standards';
  ALTER TYPE "public"."enum_navigation_header_right_children_page" ADD VALUE 'about-elearning' BEFORE 'contactPlovdiv';
  ALTER TYPE "public"."enum_navigation_header_right_page" ADD VALUE 'about-team' BEFORE 'about-standards';
  ALTER TYPE "public"."enum_navigation_header_right_page" ADD VALUE 'about-elearning' BEFORE 'contactPlovdiv';
  ALTER TYPE "public"."enum_navigation_menu_children_page" ADD VALUE 'about-team' BEFORE 'about-standards';
  ALTER TYPE "public"."enum_navigation_menu_children_page" ADD VALUE 'about-elearning' BEFORE 'contactPlovdiv';
  ALTER TYPE "public"."enum_navigation_menu_page" ADD VALUE 'about-team' BEFORE 'about-standards';
  ALTER TYPE "public"."enum_navigation_menu_page" ADD VALUE 'about-elearning' BEFORE 'contactPlovdiv';
  ALTER TYPE "public"."enum_navigation_footer_links_page" ADD VALUE 'about-team' BEFORE 'about-standards';
  ALTER TYPE "public"."enum_navigation_footer_links_page" ADD VALUE 'about-elearning' BEFORE 'contactPlovdiv';
  CREATE TABLE "about_elearning_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "about_elearning_benefits_locales" (
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "about_elearning_platforms" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL
  );
  
  ALTER TABLE "about_locales" ADD COLUMN "elearning_kicker" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "elearning_heading" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "elearning_lead" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "elearning_platforms_title" varchar;
  ALTER TABLE "about_elearning_benefits" ADD CONSTRAINT "about_elearning_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_elearning_benefits_locales" ADD CONSTRAINT "about_elearning_benefits_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_elearning_benefits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_elearning_platforms" ADD CONSTRAINT "about_elearning_platforms_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "about_elearning_benefits_order_idx" ON "about_elearning_benefits" USING btree ("_order");
  CREATE INDEX "about_elearning_benefits_parent_id_idx" ON "about_elearning_benefits" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "about_elearning_benefits_locales_locale_parent_id_unique" ON "about_elearning_benefits_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "about_elearning_benefits_locales_parent_id_idx" ON "about_elearning_benefits_locales" USING btree ("_parent_id");
  CREATE INDEX "about_elearning_platforms_order_idx" ON "about_elearning_platforms" USING btree ("_order");
  CREATE INDEX "about_elearning_platforms_parent_id_idx" ON "about_elearning_platforms" USING btree ("_parent_id");`)
}
