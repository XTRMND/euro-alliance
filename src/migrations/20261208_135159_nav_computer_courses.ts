import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Компютърни курсове» under «Професионално обучение», in the header and the mobile menu (the
// user, 08.12.2026: the page was reachable only from the homepage and the search). No schema
// change. The navigation is the client's and the seed only fills an empty one, so an existing
// one gets the link once: added last to the group that holds the farmers' programme (the seeded
// «Професионално обучение»), unless that group already links the computer courses. Removed in
// the admin afterwards, it stays removed. SQL only (docs/git-workflow.md).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   WITH target AS (
     SELECT c."_parent_id", max(c."_order") + 1 AS pos
       FROM "navigation_header_left_children" c
      WHERE EXISTS (
              SELECT 1 FROM "navigation_header_left_children" f JOIN "programs" p ON p."id" = f."program_id"
               WHERE f."_parent_id" = c."_parent_id" AND f."type" = 'program' AND p."type" = 'farmers')
        AND NOT EXISTS (
              SELECT 1 FROM "navigation_header_left_children" x LEFT JOIN "programs" p ON p."id" = x."program_id"
               WHERE x."_parent_id" = c."_parent_id"
                 AND ((x."type" = 'program' AND p."type" = 'computer')
                   OR (x."type" = 'page' AND x."page"::text = 'computerCourses')))
      GROUP BY c."_parent_id"
   ), added AS (
     INSERT INTO "navigation_header_left_children" ("_order", "_parent_id", "id", "type", "program_id")
     SELECT t.pos, t."_parent_id", substr(md5(random()::text || t."_parent_id"), 1, 24), 'program',
            (SELECT "id" FROM "programs" WHERE "type" = 'computer' ORDER BY "id" LIMIT 1)
       FROM target t
      WHERE EXISTS (SELECT 1 FROM "programs" WHERE "type" = 'computer')
     RETURNING "id"
   )
   INSERT INTO "navigation_header_left_children_locales" ("label", "_locale", "_parent_id")
   SELECT 'Компютърни курсове', 'bg', "id" FROM added;
   WITH target AS (
     SELECT c."_parent_id", max(c."_order") + 1 AS pos
       FROM "navigation_menu_children" c
      WHERE EXISTS (
              SELECT 1 FROM "navigation_menu_children" f JOIN "programs" p ON p."id" = f."program_id"
               WHERE f."_parent_id" = c."_parent_id" AND f."type" = 'program' AND p."type" = 'farmers')
        AND NOT EXISTS (
              SELECT 1 FROM "navigation_menu_children" x LEFT JOIN "programs" p ON p."id" = x."program_id"
               WHERE x."_parent_id" = c."_parent_id"
                 AND ((x."type" = 'program' AND p."type" = 'computer')
                   OR (x."type" = 'page' AND x."page"::text = 'computerCourses')))
      GROUP BY c."_parent_id"
   ), added AS (
     INSERT INTO "navigation_menu_children" ("_order", "_parent_id", "id", "type", "program_id")
     SELECT t.pos, t."_parent_id", substr(md5(random()::text || t."_parent_id"), 1, 24), 'program',
            (SELECT "id" FROM "programs" WHERE "type" = 'computer' ORDER BY "id" LIMIT 1)
       FROM target t
      WHERE EXISTS (SELECT 1 FROM "programs" WHERE "type" = 'computer')
     RETURNING "id"
   )
   INSERT INTO "navigation_menu_children_locales" ("label", "_locale", "_parent_id")
   SELECT 'Компютърни курсове', 'bg', "id" FROM added;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DELETE FROM "navigation_header_left_children" c USING "navigation_header_left_children_locales" l, "programs" p
    WHERE l."_parent_id" = c."id" AND l."label" = 'Компютърни курсове'
      AND c."type" = 'program' AND p."id" = c."program_id" AND p."type" = 'computer';
   DELETE FROM "navigation_menu_children" c USING "navigation_menu_children_locales" l, "programs" p
    WHERE l."_parent_id" = c."id" AND l."label" = 'Компютърни курсове'
      AND c."type" = 'program' AND p."id" = c."program_id" AND p."type" = 'computer';`)
}
