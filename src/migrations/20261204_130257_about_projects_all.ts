import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Trello #36: the About page lists every published funded project, in the list's drag order
// (`orderable`), instead of the projects picked in the About global. The order starts as the
// picked one, then the projects nobody picked, by id. Keys are Payload's fractional-index keys
// ('a0', 'a1', …), so the next project created goes after them.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "about_rels" DROP CONSTRAINT "about_rels_funded_projects_fk";

  DROP INDEX "about_rels_funded_projects_id_idx";
  ALTER TABLE "funded_projects" ADD COLUMN "_order" varchar;
  ALTER TABLE "_funded_projects_v" ADD COLUMN "version__order" varchar;
  CREATE INDEX "funded_projects__order_idx" ON "funded_projects" USING btree ("_order");
  CREATE INDEX "_funded_projects_v_version_version__order_idx" ON "_funded_projects_v" USING btree ("version__order");

  WITH "picked" AS (
    SELECT "funded_projects_id" AS "id", min("order") AS "pos"
    FROM "about_rels"
    WHERE "path" = 'projects.projects' AND "funded_projects_id" IS NOT NULL
    GROUP BY "funded_projects_id"
  ), "ranked" AS (
    SELECT "p"."id",
      row_number() OVER (ORDER BY "picked"."pos" IS NULL, "picked"."pos", "p"."id") AS "rn"
    FROM "funded_projects" "p" LEFT JOIN "picked" ON "picked"."id" = "p"."id"
  )
  UPDATE "funded_projects" "f"
  SET "_order" = 'a' || substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', "ranked"."rn"::int, 1)
  FROM "ranked" WHERE "ranked"."id" = "f"."id";

  UPDATE "_funded_projects_v" "v" SET "version__order" = "f"."_order"
  FROM "funded_projects" "f" WHERE "v"."parent_id" = "f"."id";

  DELETE FROM "about_rels" WHERE "path" = 'projects.projects';
  ALTER TABLE "about_rels" DROP COLUMN "funded_projects_id";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "funded_projects__order_idx";
  DROP INDEX "_funded_projects_v_version_version__order_idx";
  ALTER TABLE "about_rels" ADD COLUMN "funded_projects_id" integer;
  ALTER TABLE "about_rels" ADD CONSTRAINT "about_rels_funded_projects_fk" FOREIGN KEY ("funded_projects_id") REFERENCES "public"."funded_projects"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "about_rels_funded_projects_id_idx" ON "about_rels" USING btree ("funded_projects_id");

  INSERT INTO "about_rels" ("order", "parent_id", "path", "funded_projects_id")
  SELECT row_number() OVER (ORDER BY "f"."_order", "f"."id"), "a"."id", 'projects.projects', "f"."id"
  FROM "funded_projects" "f" CROSS JOIN (SELECT "id" FROM "about" ORDER BY "id" LIMIT 1) "a"
  WHERE "f"."_status" = 'published';

  ALTER TABLE "funded_projects" DROP COLUMN "_order";
  ALTER TABLE "_funded_projects_v" DROP COLUMN "version__order";`)
}
