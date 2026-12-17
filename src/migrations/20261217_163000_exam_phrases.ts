import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «НВО - подготовка» and «ДЗИ - подготовка» in the БЕЛ notebook read «НВО: подготовка» and
// «ДЗИ: подготовка» (v0.94.2): a hyphen with a space on each side stood for a dash, and a short
// label at the start of a line takes a colon (v0.86.0). No schema change. Only a phrase still
// as seeded changes; an edited one stays. The programme and its versions alike.
const pairs: [string, string][] = [
  ['НВО - подготовка', 'НВО: подготовка'],
  ['ДЗИ - подготовка', 'ДЗИ: подготовка'],
]

const tables = ['programs_notebook_phrases', '_programs_v_version_notebook_phrases']

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const table of tables)
    for (const [from, to] of pairs)
      await db.execute(sql`UPDATE ${sql.identifier(table)} SET "phrase" = ${to} WHERE "phrase" = ${from}`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const table of tables)
    for (const [from, to] of pairs)
      await db.execute(sql`UPDATE ${sql.identifier(table)} SET "phrase" = ${from} WHERE "phrase" = ${to}`)
}
