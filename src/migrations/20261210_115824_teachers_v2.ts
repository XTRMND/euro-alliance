import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Педагогически специалисти» v2 (Trello #57, Figma 911:1515).
//
// The schema: a «Стъпки» section's plain navy band (`plainBand`) becomes the rows on a chalkboard,
// on paper (`board`): the value is renamed, so the teachers' «Обучения за педагогически
// специалисти» changes without a data edit, in the published row and in every version. Nothing
// else is stored differently: the hero's art, the Course cards and the wide notebook are the
// page's. SQL only (docs/git-workflow.md).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TYPE "public"."enum_programs_blocks_steps_layout" RENAME VALUE 'plainBand' TO 'board';
  ALTER TYPE "public"."enum__programs_v_blocks_steps_layout" RENAME VALUE 'plainBand' TO 'board';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TYPE "public"."enum_programs_blocks_steps_layout" RENAME VALUE 'board' TO 'plainBand';
  ALTER TYPE "public"."enum__programs_v_blocks_steps_layout" RENAME VALUE 'board' TO 'plainBand';`)
}
