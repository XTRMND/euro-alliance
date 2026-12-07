import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Trello #30: the section pages move to the old site's addresses (/kursove → /courses,
// /ezitsi/angliyski/vazrastni → /language-education/language-education-for-adults/english-language …).
// The transliterated addresses were only on staging, but they're stored in content: the import's
// redirect targets, links inside rich text (news, programme FAQ answers), the pages inquiries were
// sent from, and whatever the client typed. Every text and JSON column of the content tables is
// rewritten path for path, except `redirects.from` (the old site's own addresses) and Payload's own
// tables. A path is only rewritten where it starts a value or follows a quote, a space or a
// bracket, so a full address elsewhere (https://…/kursove) is left alone. The map is written out
// here, not imported, so the migration doesn't change if the routes do. The down maps back.

const languages: [string, string][] = [
  ['angliyski', 'english'],
  ['nemski', 'german'],
  ['frenski', 'french'],
  ['ispanski', 'spanish'],
  ['italianski', 'italian'],
  ['balgarski', 'bulgarian'],
  ['ruski', 'russian'],
]
const audiences: [string, string][] = [
  ['vazrastni', 'language-education-for-adults'],
  ['uchenitsi', 'language-education-for-students'],
]

/** Old → new, the longer paths first. */
const paths: [string, string][] = [
  ...languages.flatMap(([value, language]) =>
    audiences.map(([audienceValue, audience]): [string, string] => [
      `/ezitsi/${value}/${audienceValue}`,
      `/language-education/${audience}/${language}-language`,
    ]),
  ),
  ['/profesionalno-obuchenie/profesii', '/professional-education/professions-and-specialty'],
  [
    '/profesionalno-obuchenie/pedagogicheski-spetsialisti',
    '/professional-education/pedagogical-specialists',
  ],
  ['/profesionalno-obuchenie/zemedeltsi', '/professional-education/training-for-farmers'],
  ['/kompyutarni-kursove', '/computer-education'],
  ['/kursove', '/courses'],
  ['/novini', '/news'],
  ['/vaucheri', '/vouchers'],
  ['/kontakti', '/contact-us'],
  ['/prevodi', '/translations'],
  ['/poveritelnost', '/about-us/personal-data-gdpr'],
  ['/za-nas', '/about-us'],
  ['/biskvitki', '/cookies'],
  ['/tarsene', '/search'],
]

const before = `(^|["'\\s(\\[])`
const after = `(?=[/?#"'\\s)\\]]|$)`
const quote = (text: string) => text.replace(/'/g, "''")

type Column = { table: string; column: string; json: boolean }

async function textColumns(db: MigrateUpArgs['db']): Promise<Column[]> {
  const { rows } = await db.execute(sql`
    SELECT table_name, column_name, data_type FROM information_schema.columns
    WHERE table_schema = 'public'
      AND data_type IN ('text', 'character varying', 'jsonb')
      AND table_name NOT LIKE 'payload\_%'
      AND NOT (table_name = 'redirects' AND column_name = 'from')
    ORDER BY table_name, column_name`)
  return (rows as { table_name: string; column_name: string; data_type: string }[]).map((row) => ({
    table: row.table_name,
    column: row.column_name,
    json: row.data_type === 'jsonb',
  }))
}

/** Rewrites every path of `map` in every content column, and the news listing's page parameter. */
async function rewrite(
  db: MigrateUpArgs['db'],
  map: [string, string][],
  news: string,
  [fromParam, toParam]: [string, string],
) {
  const any = `${before}(${map.map(([from]) => from).join('|')})${after}`
  for (const { table, column, json } of await textColumns(db)) {
    const value = json ? `"${column}"::text` : `"${column}"`
    const { rows } = await db.execute(
      sql.raw(`SELECT count(*)::int AS n FROM "${table}" WHERE ${value} ~ '${quote(any)}'`),
    )
    if (!(rows[0] as { n: number }).n) continue
    let expression = value
    for (const [from, to] of map) {
      expression = `regexp_replace(${expression}, '${quote(`${before}${from}${after}`)}', '\\1${to}', 'g')`
    }
    // The news listing's page, on its rewritten path: ?stranitsa=2 was ?page=2.
    expression = `regexp_replace(${expression}, '${quote(`(${news}\\?(?:[^"'\\s]*&)?)${fromParam}=`)}', '\\1${toParam}=', 'g')`
    await db.execute(
      sql.raw(
        `UPDATE "${table}" SET "${column}" = ${json ? `(${expression})::jsonb` : expression} WHERE ${value} ~ '${quote(any)}'`,
      ),
    )
  }
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await rewrite(db, paths, '/news', ['stranitsa', 'page'])
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // New → old, the longer paths first: the privacy page before About, which it starts with.
  const back = paths.map(([from, to]): [string, string] => [to, from])
  back.sort((a, b) => b[0].length - a[0].length)
  await rewrite(db, back, '/novini', ['page', 'stranitsa'])
}
