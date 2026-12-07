import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'
import { capSlug, slugify } from '@/lib/slug'

// Trello #37: a funded project's page details (stage, text, documents, disclaimer, photo) and its
// slug, for the Projects page's dialog (?proekt=<slug>). The existing projects get a slug from
// their title, in their published row and in each version, so «Повече за проекта» works at once.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_funded_projects_stage" AS ENUM('current', 'finished');
  CREATE TYPE "public"."enum__funded_projects_v_version_stage" AS ENUM('current', 'finished');
  CREATE TABLE "funded_projects_documents" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "funded_projects_documents_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "funded_projects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"files_id" integer,
  	"media_id" integer
  );
  
  CREATE TABLE "_funded_projects_v_version_documents" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_funded_projects_v_version_documents_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_funded_projects_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"files_id" integer,
  	"media_id" integer
  );
  
  ALTER TABLE "funded_projects" ADD COLUMN "stage" "enum_funded_projects_stage" DEFAULT 'current';
  ALTER TABLE "funded_projects" ADD COLUMN "photo_id" integer;
  ALTER TABLE "funded_projects_locales" ADD COLUMN "description" jsonb;
  ALTER TABLE "funded_projects_locales" ADD COLUMN "disclaimer" varchar;
  ALTER TABLE "funded_projects_locales" ADD COLUMN "slug" varchar;
  ALTER TABLE "_funded_projects_v" ADD COLUMN "version_stage" "enum__funded_projects_v_version_stage" DEFAULT 'current';
  ALTER TABLE "_funded_projects_v" ADD COLUMN "version_photo_id" integer;
  ALTER TABLE "_funded_projects_v_locales" ADD COLUMN "version_description" jsonb;
  ALTER TABLE "_funded_projects_v_locales" ADD COLUMN "version_disclaimer" varchar;
  ALTER TABLE "_funded_projects_v_locales" ADD COLUMN "version_slug" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "projects_page_kicker" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "projects_page_heading" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "projects_page_highlight" varchar;
  ALTER TABLE "about_locales" ADD COLUMN "projects_page_lead" varchar;
  ALTER TABLE "funded_projects_documents" ADD CONSTRAINT "funded_projects_documents_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."funded_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "funded_projects_documents_locales" ADD CONSTRAINT "funded_projects_documents_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."funded_projects_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "funded_projects_rels" ADD CONSTRAINT "funded_projects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."funded_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "funded_projects_rels" ADD CONSTRAINT "funded_projects_rels_files_fk" FOREIGN KEY ("files_id") REFERENCES "public"."files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "funded_projects_rels" ADD CONSTRAINT "funded_projects_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_funded_projects_v_version_documents" ADD CONSTRAINT "_funded_projects_v_version_documents_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_funded_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_funded_projects_v_version_documents_locales" ADD CONSTRAINT "_funded_projects_v_version_documents_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_funded_projects_v_version_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_funded_projects_v_rels" ADD CONSTRAINT "_funded_projects_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_funded_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_funded_projects_v_rels" ADD CONSTRAINT "_funded_projects_v_rels_files_fk" FOREIGN KEY ("files_id") REFERENCES "public"."files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_funded_projects_v_rels" ADD CONSTRAINT "_funded_projects_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "funded_projects_documents_order_idx" ON "funded_projects_documents" USING btree ("_order");
  CREATE INDEX "funded_projects_documents_parent_id_idx" ON "funded_projects_documents" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "funded_projects_documents_locales_locale_parent_id_unique" ON "funded_projects_documents_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "funded_projects_documents_locales_parent_id_idx" ON "funded_projects_documents_locales" USING btree ("_parent_id");
  CREATE INDEX "funded_projects_rels_order_idx" ON "funded_projects_rels" USING btree ("order");
  CREATE INDEX "funded_projects_rels_parent_idx" ON "funded_projects_rels" USING btree ("parent_id");
  CREATE INDEX "funded_projects_rels_path_idx" ON "funded_projects_rels" USING btree ("path");
  CREATE INDEX "funded_projects_rels_files_id_idx" ON "funded_projects_rels" USING btree ("files_id");
  CREATE INDEX "funded_projects_rels_media_id_idx" ON "funded_projects_rels" USING btree ("media_id");
  CREATE INDEX "_funded_projects_v_version_documents_order_idx" ON "_funded_projects_v_version_documents" USING btree ("_order");
  CREATE INDEX "_funded_projects_v_version_documents_parent_id_idx" ON "_funded_projects_v_version_documents" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_funded_projects_v_version_documents_locales_locale_parent_i" ON "_funded_projects_v_version_documents_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_funded_projects_v_version_documents_locales_parent_id_idx" ON "_funded_projects_v_version_documents_locales" USING btree ("_parent_id");
  CREATE INDEX "_funded_projects_v_rels_order_idx" ON "_funded_projects_v_rels" USING btree ("order");
  CREATE INDEX "_funded_projects_v_rels_parent_idx" ON "_funded_projects_v_rels" USING btree ("parent_id");
  CREATE INDEX "_funded_projects_v_rels_path_idx" ON "_funded_projects_v_rels" USING btree ("path");
  CREATE INDEX "_funded_projects_v_rels_files_id_idx" ON "_funded_projects_v_rels" USING btree ("files_id");
  CREATE INDEX "_funded_projects_v_rels_media_id_idx" ON "_funded_projects_v_rels" USING btree ("media_id");
  ALTER TABLE "funded_projects" ADD CONSTRAINT "funded_projects_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_funded_projects_v" ADD CONSTRAINT "_funded_projects_v_version_photo_id_media_id_fk" FOREIGN KEY ("version_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "funded_projects_photo_idx" ON "funded_projects" USING btree ("photo_id");
  CREATE UNIQUE INDEX "funded_projects_slug_idx" ON "funded_projects_locales" USING btree ("slug","_locale");
  CREATE INDEX "_funded_projects_v_version_version_photo_idx" ON "_funded_projects_v" USING btree ("version_photo_id");
  CREATE INDEX "_funded_projects_v_version_version_slug_idx" ON "_funded_projects_v_locales" USING btree ("version_slug","_locale");`)

  const taken = new Set<string>()
  const { rows } = await db.execute(
    sql`SELECT id, _locale, title FROM funded_projects_locales ORDER BY _parent_id, id`,
  )
  for (const row of rows as { id: number; _locale: string; title: string | null }[]) {
    const base = capSlug(slugify(row.title ?? '')) || 'proekt'
    let slug = base
    for (let n = 2; taken.has(`${row._locale}:${slug}`); n++) slug = `${base}-${n}`
    taken.add(`${row._locale}:${slug}`)
    await db.execute(sql`UPDATE funded_projects_locales SET slug = ${slug} WHERE id = ${row.id}`)
  }
  // Each version keeps its document's slug, so restoring an old version doesn't drop it.
  await db.execute(sql`
    UPDATE _funded_projects_v_locales AS vl SET version_slug = l.slug
    FROM _funded_projects_v AS v, funded_projects_locales AS l
    WHERE vl._parent_id = v.id AND l._parent_id = v.parent_id AND l._locale = vl._locale`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "funded_projects_documents" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "funded_projects_documents_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "funded_projects_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_funded_projects_v_version_documents" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_funded_projects_v_version_documents_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_funded_projects_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "funded_projects_documents" CASCADE;
  DROP TABLE "funded_projects_documents_locales" CASCADE;
  DROP TABLE "funded_projects_rels" CASCADE;
  DROP TABLE "_funded_projects_v_version_documents" CASCADE;
  DROP TABLE "_funded_projects_v_version_documents_locales" CASCADE;
  DROP TABLE "_funded_projects_v_rels" CASCADE;
  ALTER TABLE "funded_projects" DROP CONSTRAINT "funded_projects_photo_id_media_id_fk";
  
  ALTER TABLE "_funded_projects_v" DROP CONSTRAINT "_funded_projects_v_version_photo_id_media_id_fk";
  
  DROP INDEX "funded_projects_photo_idx";
  DROP INDEX "funded_projects_slug_idx";
  DROP INDEX "_funded_projects_v_version_version_photo_idx";
  DROP INDEX "_funded_projects_v_version_version_slug_idx";
  ALTER TABLE "funded_projects" DROP COLUMN "stage";
  ALTER TABLE "funded_projects" DROP COLUMN "photo_id";
  ALTER TABLE "funded_projects_locales" DROP COLUMN "description";
  ALTER TABLE "funded_projects_locales" DROP COLUMN "disclaimer";
  ALTER TABLE "funded_projects_locales" DROP COLUMN "slug";
  ALTER TABLE "_funded_projects_v" DROP COLUMN "version_stage";
  ALTER TABLE "_funded_projects_v" DROP COLUMN "version_photo_id";
  ALTER TABLE "_funded_projects_v_locales" DROP COLUMN "version_description";
  ALTER TABLE "_funded_projects_v_locales" DROP COLUMN "version_disclaimer";
  ALTER TABLE "_funded_projects_v_locales" DROP COLUMN "version_slug";
  ALTER TABLE "about_locales" DROP COLUMN "projects_page_kicker";
  ALTER TABLE "about_locales" DROP COLUMN "projects_page_heading";
  ALTER TABLE "about_locales" DROP COLUMN "projects_page_highlight";
  ALTER TABLE "about_locales" DROP COLUMN "projects_page_lead";
  DROP TYPE "public"."enum_funded_projects_stage";
  DROP TYPE "public"."enum__funded_projects_v_version_stage";`)
}
