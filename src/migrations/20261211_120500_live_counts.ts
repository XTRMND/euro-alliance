import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Педагогически специалисти» counts its programmes in its texts too (the user, 11.12.2026): a
// hidden programme took the bubble to 28 while «Всички 29 програми» and «29 одобрени програми»
// stayed. `{брой}` in a programme's texts is the bubble's number (src/lib/programs.ts). No schema
// change. Only the two texts that still read as seeded change, in the page and its versions;
// rewritten in the admin, they stay as written.

// One statement per query: a query with parameters can't hold several.
const swap = (from: string, to: string) => [
  sql`
   UPDATE "programs_hero_ctas_locales" l SET "label" = ${`Всички ${to} програми`}
     FROM "programs_hero_ctas" c JOIN "programs" p ON p."id" = c."_parent_id"
    WHERE l."_parent_id" = c."id" AND p."type" = 'teachers' AND l."label" = ${`Всички ${from} програми`}`,
  sql`
   UPDATE "_programs_v_version_hero_ctas_locales" l SET "label" = ${`Всички ${to} програми`}
     FROM "_programs_v_version_hero_ctas" c JOIN "_programs_v" v ON v."id" = c."_parent_id"
    WHERE l."_parent_id" = c."id" AND v."version_type" = 'teachers'
      AND l."label" = ${`Всички ${from} програми`}`,
  sql`
   UPDATE "programs_blocks_rich_text_locales" l
      SET "body" = replace(l."body"::text, ${`"${from} одобрени програми"`}, ${`"${to} одобрени програми"`})::jsonb
     FROM "programs_blocks_rich_text" b JOIN "programs" p ON p."id" = b."_parent_id"
    WHERE l."_parent_id" = b."id" AND p."type" = 'teachers'
      AND strpos(l."body"::text, ${`"${from} одобрени програми"`}) > 0`,
  sql`
   UPDATE "_programs_v_blocks_rich_text_locales" l
      SET "body" = replace(l."body"::text, ${`"${from} одобрени програми"`}, ${`"${to} одобрени програми"`})::jsonb
     FROM "_programs_v_blocks_rich_text" b JOIN "_programs_v" v ON v."id" = b."_parent_id"
    WHERE l."_parent_id" = b."id" AND v."version_type" = 'teachers'
      AND strpos(l."body"::text, ${`"${from} одобрени програми"`}) > 0`,
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const statement of swap('29', '{брой}')) await db.execute(statement)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const statement of swap('{брой}', '29')) await db.execute(statement)
}
