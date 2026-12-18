import { randomBytes } from 'node:crypto'
import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// The footer becomes a site map (v0.92.0; the user, 17.12.2026: «a lot of these redirect to the
// same page / parts of it… needs a whole new restructuring»): one link per page, as the header
// has them; Facebook moves under the logo (the «Сайт» global's address). Only a footer that still
// reads as seeded (the base seed's links of v0.27.0) is replaced: one the office has edited is
// left as it is, and the log says so. No schema change.

type Link = { label: string; page?: string; program?: string; anchor?: string; url?: string; icon?: string }
export type Column = { heading: string; links: Link[] }

// What the base seed wrote until v0.92.0 (src/seed/data.ts), as stored.
export const seeded: Column[] = [
  {
    heading: 'Обучение',
    links: [
      { label: 'Курсове', page: 'courses' },
      { label: 'Езици за ученици', page: 'languagesStudents' },
      { label: 'Езици за възрастни', page: 'languagesAdults' },
      { label: 'Професионално обучение', program: 'vocational' },
      { label: 'Ваучери', program: 'vouchers' },
    ],
  },
  {
    heading: 'Преводи',
    links: [
      { label: 'Писмени преводи', program: 'translations', anchor: 'pismeni-prevodi' },
      { label: 'Устни преводи', program: 'translations', anchor: 'ustni-prevodi' },
      { label: 'Изпрати документ', page: 'sendDocument' },
    ],
  },
  {
    heading: 'За нас',
    links: [
      { label: 'История', page: 'aboutHistory' },
      { label: 'Проекти', page: 'about-projects' },
      { label: 'Документи', page: 'about-documents' },
      { label: 'Защита на данните', page: 'privacy' },
    ],
  },
  {
    heading: 'Контакти',
    links: [
      { label: 'Форма за контакти', page: 'contact' },
      { label: 'Facebook', url: 'https://www.facebook.com/EvroAlians', icon: 'facebook' },
      { label: 'Пловдив', page: 'contactPlovdiv' },
      { label: 'София', page: 'contactSofia' },
    ],
  },
]

// The site map (src/seed/data.ts since v0.92.0). A programme's page is linked as the programme,
// so the link follows it and hides while it isn't published (as the seed picks them).
export const sitemap: Column[] = [
  {
    heading: 'Езикови курсове',
    links: [
      { label: 'Курсове', page: 'courses' },
      { label: 'Изпити и сертификати', page: 'certificates' },
      { label: 'Курсове с ваучер', program: 'vouchers' },
    ],
  },
  {
    heading: 'Професионално обучение',
    links: [
      { label: 'ЦПО професии', program: 'vocational' },
      { label: 'Педагогически специалисти', program: 'teachers' },
      { label: 'Земеделски производители', program: 'farmers' },
      { label: 'Компютърни курсове', program: 'computer' },
    ],
  },
  {
    heading: 'Преводи',
    links: [
      { label: 'Преводи и легализация', program: 'translations' },
      { label: 'Изпрати документ', page: 'sendDocument' },
    ],
  },
  {
    heading: 'Евро Алианс',
    links: [
      { label: 'За нас', page: 'about' },
      { label: 'Проекти', page: 'about-projects' },
      { label: 'Новини', page: 'news' },
      { label: 'Контакти', page: 'contact' },
    ],
  },
]

// A programme link's page when its programme is missing (a database without the programmes).
const programPages: Record<string, string> = {
  vocational: 'professions',
  vouchers: 'vouchers',
  teachers: 'teachers',
  farmers: 'farmers',
  computer: 'computerCourses',
  translations: 'translations',
}

type Rows<T> = { rows: T[] }
type Db = MigrateUpArgs['db']

async function programIds(db: Db): Promise<Map<string, number>> {
  const { rows } = (await db.execute(
    sql`SELECT DISTINCT ON ("type") "type"::text AS "type", "id" FROM "programs" ORDER BY "type", "id"`,
  )) as Rows<{ type: string; id: number }>
  return new Map(rows.map((row) => [row.type, row.id]))
}

/** The stored footer, in the shape above (programme ids as their types). */
export async function storedFooter(db: Db): Promise<{ navigation: number | null; columns: Column[] }> {
  const { rows: navigation } = (await db.execute(
    sql`SELECT "id" FROM "navigation" ORDER BY "id" LIMIT 1`,
  )) as Rows<{ id: number }>
  const { rows } = (await db.execute(sql`
    SELECT f."id" AS "column", fl."heading", ll."label", l."type"::text AS "type",
      l."page"::text AS "page", p."type"::text AS "program", l."anchor", l."url", l."icon"::text AS "icon"
    FROM "navigation_footer" f
    JOIN "navigation_footer_locales" fl ON fl."_parent_id" = f."id" AND fl."_locale" = 'bg'
    LEFT JOIN "navigation_footer_links" l ON l."_parent_id" = f."id"
    LEFT JOIN "navigation_footer_links_locales" ll ON ll."_parent_id" = l."id" AND ll."_locale" = 'bg'
    LEFT JOIN "programs" p ON p."id" = l."program_id"
    ORDER BY f."_order", l."_order"`)) as Rows<Record<string, string | null>>
  const columns: Column[] = []
  let last: string | null = null
  for (const row of rows) {
    if (row.column !== last) columns.push({ heading: row.heading!, links: [] })
    last = row.column!
    if (!row.label) continue
    const link: Link = { label: row.label }
    if (row.type === 'page' && row.page) link.page = row.page
    if (row.type === 'program' && row.program) link.program = row.program
    if (row.anchor) link.anchor = row.anchor
    if (row.type === 'custom' && row.url) link.url = row.url
    if (row.icon) link.icon = row.icon
    columns.at(-1)!.links.push(link)
  }
  return { navigation: navigation[0]?.id ?? null, columns }
}

export const same = (a: Column[], b: Column[]) => JSON.stringify(a) === JSON.stringify(b)

export async function write(db: Db, navigation: number, columns: Column[]) {
  const programs = await programIds(db)
  await db.execute(sql`DELETE FROM "navigation_footer" WHERE "_parent_id" = ${navigation}`)
  for (const [order, column] of columns.entries()) {
    const columnId = randomBytes(12).toString('hex')
    await db.execute(sql`
      INSERT INTO "navigation_footer" ("_order", "_parent_id", "id")
      VALUES (${order + 1}, ${navigation}, ${columnId})`)
    await db.execute(sql`
      INSERT INTO "navigation_footer_locales" ("heading", "_locale", "_parent_id")
      VALUES (${column.heading}, 'bg', ${columnId})`)
    for (const [linkOrder, link] of column.links.entries()) {
      const linkId = randomBytes(12).toString('hex')
      const program = link.program ? programs.get(link.program) : undefined
      const page = link.program && !program ? programPages[link.program] : link.page
      const type = program ? 'program' : link.url ? 'custom' : 'page'
      await db.execute(sql`
        INSERT INTO "navigation_footer_links"
          ("_order", "_parent_id", "id", "icon", "type", "page", "program_id", "anchor", "url")
        VALUES (${linkOrder + 1}, ${columnId}, ${linkId}, ${link.icon ?? null}, ${type},
          ${type === 'page' ? page : null}, ${program ?? null}, ${link.anchor ?? null}, ${link.url ?? null})`)
      await db.execute(sql`
        INSERT INTO "navigation_footer_links_locales" ("label", "_locale", "_parent_id")
        VALUES (${link.label}, 'bg', ${linkId})`)
    }
  }
}

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  const { navigation, columns } = await storedFooter(db)
  if (navigation === null || !columns.length) return // a new database: the base seed writes it
  if (!same(columns, seeded)) {
    payload.logger.warn(
      'footer_sitemap: the footer was edited since it was seeded; left as it is. The site map is in docs/decisions.md (v0.92.0).',
    )
    return
  }
  await write(db, navigation, sitemap)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  const { navigation, columns } = await storedFooter(db)
  if (navigation === null || !same(columns, sitemap)) return
  await write(db, navigation, seeded)
}
