// `pnpm seed:staging` (docs/seeding.md): fills the staging database from the fixtures in seed/
// through Payload's Local API, so the upload hooks make the photo tints. Safe to run again: every
// record is matched on a natural key (legacyUrl, slug, code, filename) and updated only when the
// fixture differs; nothing is duplicated. A record a person has edited in the admin is never
// overwritten, only reported (src/hooks/admin-edits.ts). Admin users aren't touched.
//   1. The base seed (src/seed): company facts, offices, programme pages, the ЦПО and teachers'
//      lists, funded projects, documents and licence scans, the privacy and cookie policies (the
//      approved Figma texts). Fill-in only, as on every start: what's there stays.
//   2. The old site (seed/, from `pnpm seed:scrape`): the news with their documents and the seven
//      covers from Figma, the approved courses and their groups, the language pages, the
//      translation languages and the funded projects of the old «Проекти» page; a 301 from every
//      document's old address. Published (the client approved all content, 02.11.2026).
// Prints the counts per collection and the missing-fields report at the end.
//   SEED_TARGET=staging pnpm seed:staging --dry-run   what it would write; writes nothing
//   SEED_TARGET=staging pnpm seed:staging             writes
import { isPriceLabel, priceLabelOf } from '@/lib/price-labels'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import config from '@payload-config'
import { getPayload, type Payload, type Where } from 'payload'
import { storedCategory } from '@/lib/courses'
import { isProfessionCode } from '@/lib/napoo'
import { professionDegrees } from '@/lib/professions'
import { type Destination, destinations } from '@/lib/destinations'
import { migrations } from '@/migrations'
import { normalizePath } from '@/lib/redirects'
import { routes } from '@/lib/routes'
import { seed } from '@/seed'
import {
  farmersProject,
  professions as seededProfessions,
  richText,
  teacherProgrammes,
} from '@/seed/programs'
import { recording, Tally } from '@/seed/tally'
import {
  type Fixtures,
  type LanguagePageFixture,
  mediaLinkPattern,
  readFixtures,
  seedMediaDir,
} from './fixtures'
import { plainText } from '../import/html-to-lexical'
import { isEmpty, same } from './compare'
import { coverFilename, type NewsCover, readNewsCovers } from './news-covers'
import { pendingMigrations } from './migrations'
import { farmersSubjects, professionCourses } from './profession-courses'
import { storedLevels } from '../../src/lib/course-levels'
import { readSchedule } from '../../src/lib/group-schedule'
import { levelTestFor } from '../../src/seed/level-tests'

// ── Guards ──────────────────────────────────────────────────────────────────
const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const unknown = args.filter((arg) => arg !== '--dry-run')
const refuse = (reason: string) => {
  console.error(`seed:staging refused: ${reason}`)
  process.exit(1)
}
if (unknown.length) refuse(`unknown argument ${unknown.join(' ')} (only --dry-run).`)
if (process.env.SEED_TARGET !== 'staging')
  refuse('set SEED_TARGET=staging. This seed is for the staging database only.')
if (process.env.ALLOW_INDEXING === 'true')
  refuse('ALLOW_INDEXING=true marks production. This seed is for staging only.')
// In production the app seeds itself when Payload starts (onInit), outside the dry run's guard.
if (process.env.NODE_ENV === 'production') refuse('unset NODE_ENV (it is "production").')
// The site's own process runs the job queues on staging (JOBS_AUTORUN=true in site.env); the seed
// mustn't run them a second time.
if (process.env.JOBS_AUTORUN === 'true') refuse('set JOBS_AUTORUN=false: the site runs the job queues.')
if (!process.env.DATABASE_URL) refuse('DATABASE_URL is not set.')

const target = new URL(process.env.DATABASE_URL!)
console.log(
  `seed:staging${dryRun ? ' --dry-run (nothing is written)' : ''}: database ${target.hostname}:${target.port || 5432}${target.pathname}, media in ${process.env.MEDIA_DIR ?? './media'}`,
)

const fixtures = await readFixtures()
console.log(
  `Fixtures scraped ${fixtures.manifest.scrapedAt.slice(0, 10)} from ${fixtures.manifest.origin} (crawl of ${fixtures.manifest.crawledAt.slice(0, 10)}).`,
)

const tally = new Tally(dryRun)
const payload = recording(await getPayload({ config }), tally)
const pending = await pendingMigrations(
  payload,
  migrations.map((migration) => migration.name),
)
if (pending.length)
  refuse(
    `the database is missing ${pending.length} migration(s) of this seed's version (${pending.join(', ')}). The site applies them when it starts: deploy, or restart staging-site, then run the seed again.`,
  )
const report = {
  /** Records a person has edited in the admin: never overwritten, listed instead. */
  edited: [] as string[],
  live: [] as string[],
  covers: [] as string[],
  courses: [] as string[],
  pages: [] as string[],
  translation: [] as string[],
  projects: [] as string[],
}

// ── Helpers ─────────────────────────────────────────────────────────────────
type Doc = Record<string, unknown> & { id: number }

type Collection = Parameters<Payload['find']>[0]['collection']

type Data = Record<string, unknown>

const nameOf = (doc: Doc) => String(doc.title ?? doc.name ?? doc.slug ?? `#${doc.id}`)

/** «12.11.2026» */
const day = (iso: unknown) => new Date(String(iso)).toLocaleDateString('bg-BG', { timeZone: 'Europe/Sofia' })

/**
 * Creates the record, or updates it when a field differs, or leaves it (skipped). A record a
 * person has edited in the admin (`adminEditedAt`, src/hooks/admin-edits.ts) is never
 * overwritten: where the fixture differs, it's reported instead. `where` is the natural key;
 * `data` may depend on the stored record. Returns the record (in a dry run, what it would be).
 */
async function upsert(collection: Collection, where: Where, values: Data | ((doc?: Doc) => Data)) {
  const found = await payload.find({
    collection,
    where,
    limit: 1,
    depth: 0,
    draft: true,
    locale: 'bg',
  })
  const doc = found.docs[0] as unknown as Doc | undefined
  const data = typeof values === 'function' ? values(doc) : values
  if (!doc)
    return (await payload.create({ collection, locale: 'bg', data } as never)) as unknown as Doc
  const changed = Object.keys(data).filter((key) => !same(data[key], doc[key]))
  if (!changed.length) {
    tally.add(collection, 'skipped')
    return doc
  }
  if (doc.adminEditedAt) {
    tally.add(collection, 'skipped')
    report.edited.push(
      `${collection} «${nameOf(doc)}», edited ${day(doc.adminEditedAt)}: the old site differs in ${changed.join(', ')}`,
    )
    return doc
  }
  tally.detail = changed.join(', ')
  return (await payload.update({
    collection,
    id: doc.id,
    locale: 'bg',
    data,
  } as never)) as unknown as Doc
}

/** A file in media, matched by its filename: uploaded once. */
async function uploadFile(
  file: { path: URL; name: string; mimetype: string },
  fields: Record<string, unknown>,
): Promise<Doc> {
  const found = await payload.find({
    collection: 'media',
    where: { filename: { equals: file.name } },
    limit: 1,
    depth: 0,
  })
  if (found.docs[0]) {
    tally.add('media', 'skipped')
    return found.docs[0] as unknown as Doc
  }
  const data = await readFile(file.path)
  return (await payload.create({
    collection: 'media',
    locale: 'bg',
    data: fields as never,
    file: { data, mimetype: file.mimetype, name: file.name, size: data.length },
  })) as unknown as Doc
}

/** Replaces links to seed/media/ files in a Lexical tree with the uploaded files' addresses. */
function resolveLinks(node: unknown, urls: Map<string, string>): unknown {
  if (Array.isArray(node)) return node.map((child) => resolveLinks(child, urls))
  if (!node || typeof node !== 'object') return node
  const out = Object.fromEntries(
    Object.entries(node).map(([key, value]) => [key, resolveLinks(value, urls)]),
  ) as Doc
  const fields = out.fields as { url?: string } | undefined
  const match = out.type === 'link' && fields?.url?.match(mediaLinkPattern)
  if (match) out.fields = { ...fields, url: urls.get(match[1]) ?? fields!.url }
  return out
}

// ── 1. The base seed ────────────────────────────────────────────────────────
console.log('1/8 The base seed (fills in what is missing)…')
await seed(payload)

// ── 2. The ЦПО and teachers' lists against the old site ─────────────────────
// The lists come from the approved Figma copy (the base seed); the old site's lists are checked
// against them by code. A code only the old site has is added; wording that differs is reported,
// not overwritten (Figma's copy is approved, and the client's edits win).
console.log("2/8 The ЦПО and teachers' lists against the old site…")
{
  const stored = await payload.find({
    collection: 'professions',
    depth: 0,
    pagination: false,
    draft: true,
  })
  // In a dry run on an empty database the base seed's list stands in for what it would create.
  const current = stored.docs.length ? stored.docs : seededProfessions
  const direction = new Map(current.map((p) => [p.directionCode, p.directionName]))
  for (const live of fixtures.professions) {
    const have = current.find((p) => p.code === live.code)
    // The code is picked from НАПОО's list since v0.93.0: one that isn't there can't be stored.
    if (!have && !isProfessionCode(live.code)) {
      report.live.push(
        `ЦПО: «${live.name}» (${live.code}) is on the old site with a code that isn't in НАПОО's list; not added.`,
      )
      continue
    }
    if (!have) {
      if (!direction.has(live.directionCode)) {
        report.live.push(
          `ЦПО: «${live.name}» (${live.code}) is on the old site in a direction the CMS doesn't have (${live.directionCode}); not added.`,
        )
        continue
      }
      await payload.create({
        collection: 'professions',
        locale: 'bg',
        data: {
          ...live,
          degrees: live.degrees.map((degree) => ({ degree })),
          directionName: direction.get(live.directionCode)!,
          _status: 'published',
        },
      })
      report.live.push(`ЦПО: «${live.name}» (${live.code}) added from the old site.`)
      continue
    }
    if (have.name !== live.name)
      report.live.push(
        `ЦПО ${live.code}: the CMS says «${have.name}», the old site «${live.name}»; kept.`,
      )
    const haveDegrees = professionDegrees(have.degrees)
    if (haveDegrees.join() !== [...live.degrees].sort().join())
      report.live.push(
        `ЦПО ${live.code}: degrees ${haveDegrees.join(', ')} in the CMS, ${live.degrees.join(', ')} on the old site; kept.`,
      )
  }
  for (const have of current)
    if (!fixtures.professions.some((live) => live.code === have.code))
      report.live.push(`ЦПО ${have.code} «${have.name}» isn't on the old site any more; kept.`)

  const storedProgrammes = await payload.find({
    collection: 'teacher-programmes',
    depth: 0,
    pagination: false,
    draft: true,
  })
  const programmes = storedProgrammes.docs.length ? storedProgrammes.docs : teacherProgrammes
  let wording = 0
  for (const live of fixtures.teacherProgrammes) {
    const have = programmes.find((p) => p.number === live.number)
    if (!have) {
      report.live.push(
        `Teachers: programme ${live.code} «${live.title}» is on the old site, not in the CMS; not added (its place in the list is the office's).`,
      )
      continue
    }
    // The CMS has the old site's titles since v0.62.0, with « – » for « - ».
    if (have.title !== live.title.replace(/ - /g, ' – ')) wording++
  }
  if (wording)
    report.live.push(
      `Teachers: ${wording} of ${fixtures.teacherProgrammes.length} programme titles differ from the old site's (codes 38010001–38010029 match); the CMS's kept.`,
    )
}

// ── 3. Documents linked from the news ───────────────────────────────────────
console.log('3/8 Documents linked from the news…')
const documentUrls = new Map<string, string>()
const documentIds = new Map<string, number>()
for (const document of fixtures.documents) {
  const doc = await uploadFile(
    {
      path: new URL(document.filename, seedMediaDir),
      name: document.filename,
      mimetype: document.mimetype,
    },
    { alt: document.alt, kind: 'scan', altReviewed: false },
  )
  const url = String(doc.url ?? `/api/media/file/${document.filename}`)
  documentUrls.set(document.filename, url)
  documentIds.set(document.filename, doc.id)
  // The old address, for links and bookmarks to it (Trello #37): one 301 to the file.
  await upsert('redirects', { from: { equals: normalizePath(new URL(document.source).pathname) } }, {
    from: normalizePath(new URL(document.source).pathname),
    to: url,
    source: 'import',
  })
}

// ── 4. News, with their covers ──────────────────────────────────────────────
// Figma's seven first; then, where an article still has none, the cover picked for it
// (seed/news-covers.json): the client's own picture from the old site, or the free photo that
// replaces a stock one. A cover an article already has is never changed.
console.log(`4/8 News (${fixtures.news.length}) with their covers…`)
const newsCovers = await readNewsCovers()

const maxCoverWidth = 2880
let lastDownload = 0

/** The client's own picture from the old site: one request a second, checked against its sha256. */
async function downloadCover(cover: NewsCover & { source: 'old-site' }): Promise<Buffer | string> {
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, lastDownload + 1000 - Date.now())))
  lastDownload = Date.now()
  const response = await fetch(cover.url, {
    headers: { 'user-agent': 'EuroAlliance-site-migration/1.0 (content migration to the new euro-alliance.net)' },
    signal: AbortSignal.timeout(60_000),
  }).catch((error: unknown) => String(error))
  if (typeof response === 'string') return `not downloaded (${response})`
  if (!response.ok) return `not downloaded (the old site answered ${response.status})`
  const data = Buffer.from(await response.arrayBuffer())
  if (createHash('sha256').update(data).digest('hex') !== cover.sha256)
    return 'not the file that was looked at (its sha256 differs)'
  // The largest are over 4000px wide; nothing shows a cover wider than the tints are stored.
  return cover.width > maxCoverWidth
    ? sharp(data).resize({ width: maxCoverWidth }).toBuffer()
    : data
}

/** The media of a cover, uploaded once by its filename; undefined when it can't be had. */
async function coverMedia(cover: NewsCover, title: string): Promise<number | undefined> {
  const name = coverFilename(cover)
  // The same picture on several articles: looked up, downloaded and counted once.
  if (coverIds.has(name)) return coverIds.get(name)
  const id = await storedCoverMedia(cover, name, title)
  coverIds.set(name, id)
  return id
}

const coverIds = new Map<string, number | undefined>()

async function storedCoverMedia(
  cover: NewsCover,
  name: string,
  title: string,
): Promise<number | undefined> {
  const found = await payload.find({
    collection: 'media',
    where: { filename: { equals: name } },
    limit: 1,
    depth: 0,
  })
  if (found.docs[0]) {
    tally.add('media', 'skipped')
    return found.docs[0].id
  }
  const fields = {
    alt: cover.alt,
    kind: 'photo',
    textInImage: cover.textInImage,
    altReviewed: false,
    ...(cover.source === 'unsplash' ? { credit: cover.credit } : {}),
  }
  let data: Buffer | string = Buffer.alloc(0)
  if (!dryRun) {
    data =
      cover.source === 'old-site'
        ? await downloadCover(cover)
        : await readFile(new URL(`../../${cover.file}`, import.meta.url))
    if (typeof data === 'string') {
      report.covers.push(`«${title}»: its cover from the old site was ${data}; left without one.`)
      return undefined
    }
  }
  const mimetype = cover.source === 'old-site' ? cover.mimetype : 'image/jpeg'
  const media = await payload.create({
    collection: 'media',
    locale: 'bg',
    data: fields as never,
    file: { data, mimetype, name, size: data.length },
  })
  return media.id
}

// Only articles that have no cover and nobody has edited get one: looked up before anything is
// downloaded, so a second run fetches nothing.
const storedNews = await payload.find({
  collection: 'news',
  depth: 0,
  draft: true,
  pagination: false,
  select: { legacyId: true, cover: true, adminEditedAt: true },
})
const settled = new Set(
  storedNews.docs.filter((doc) => doc.cover || doc.adminEditedAt).map((doc) => Number(doc.legacyId)),
)
const pickedCovers = new Map<number, number>()
const titleOf = new Map(fixtures.news.map((article) => [article.legacyId, article.title]))
for (const cover of newsCovers.covers) {
  if (settled.has(cover.legacyId) || !titleOf.has(cover.legacyId)) continue
  const media = await coverMedia(cover, titleOf.get(cover.legacyId)!)
  if (media !== undefined) pickedCovers.set(cover.legacyId, media)
}
const figmaCovers = new Map<number, number>()
for (const cover of fixtures.covers) {
  const media = await uploadFile(
    {
      path: new URL(`../../${cover.file}`, import.meta.url),
      name: `figma-news-${cover.legacyId}.jpg`,
      mimetype: 'image/jpeg',
    },
    // The alt texts are drafts (figma-covers.json), for an editor to review.
    { alt: cover.alt, kind: 'photo', textInImage: cover.textInImage, altReviewed: false },
  )
  figmaCovers.set(cover.legacyId, media.id)
  if (!fixtures.news.some((article) => article.legacyId === cover.legacyId))
    report.covers.push(`No article /News/${cover.legacyId} for its Figma cover.`)
}
let covered = 0
for (const article of fixtures.news) {
  if (!article.date) continue // The date is required, and never made up: in the report.
  const figma = figmaCovers.get(article.legacyId) ?? pickedCovers.get(article.legacyId)
  await upsert(
    'news',
    { or: [{ legacyUrl: { equals: article.legacyUrl } }, { slug: { equals: article.slug } }] },
    (doc) => {
      // A cover chosen since stays; Figma's, or the one picked, goes only where there's none.
      const current = doc?.cover
      if (current) covered++
      else if (figma) covered++
      if (current && figmaCovers.has(article.legacyId) && current !== figma)
        report.covers.push(`«${article.title}» keeps the cover chosen since, not Figma's.`)
      return {
        title: article.title,
        slug: article.slug,
        date: article.date,
        excerpt: article.excerpt,
        body: resolveLinks(article.body, documentUrls),
        ...(figma && !current ? { cover: figma } : {}),
        legacyId: article.legacyId,
        legacyUrl: article.legacyUrl,
        _status: 'published',
      }
    },
  )
}

/** A fixture's fields without «Провежда се». */
const withoutAvailability = <T extends object>(data: T): Omit<T, 'availability'> =>
  Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'availability')) as Omit<
    T,
    'availability'
  >

// ── 5. Courses ──────────────────────────────────────────────────────────────
console.log(`5/8 Courses (${fixtures.courses.length})…`)
{
  const offices = await payload.find({ collection: 'offices', depth: 0, pagination: false })
  const coursesOffice = offices.docs.find((office) => office.role === 'courses')?.id
  const project = await payload.find({
    collection: 'funded-projects',
    where: { title: { equals: farmersProject.title } },
    depth: 0,
    limit: 1,
    draft: true,
  })
  const qualifications = new Map<string, Data>()
  for (const { slug, profession: code, ...fields } of professionCourses) {
    const { docs } = await payload.find({
      collection: 'professions',
      where: { code: { equals: code } },
      depth: 0,
      limit: 1,
      draft: true,
    })
    if (!docs[0]) {
      if (!dryRun) throw new Error(`Missing profession ${code} for ${slug}`)
      continue
    }
    qualifications.set(slug, {
      ...fields,
      profession: docs[0].id,
      ...(project.docs[0] ? { fundedProject: project.docs[0].id } : {}),
      subjects: farmersSubjects.map((name) => ({ name })),
    })
  }
  for (const course of fixtures.courses) {
    const matches = await payload.find({
      collection: 'courses',
      where: {
        or: [
          { slug: { equals: course.slug } },
          ...(course.legacyUrls.length ? [{ legacyUrl: { in: course.legacyUrls } }] : []),
        ],
      },
      pagination: false,
      depth: 0,
      draft: true,
    })
    // An earlier import made a course of each old dated entry; the approved course takes them in
    // as groups, so those go (their old addresses come to this course).
    const keep = matches.docs.find((doc) => doc.slug === course.slug) ?? matches.docs[0]
    for (const doc of matches.docs.filter((doc) => doc.id !== keep?.id)) {
      if (doc.adminEditedAt) {
        report.edited.push(
          `courses «${doc.title}», edited ${day(doc.adminEditedAt)}: an old entry the approved course «${course.title}» takes in as a group; not deleted`,
        )
        continue
      }
      await payload.delete({ collection: 'courses', id: doc.id })
      report.courses.push(`«${doc.title}» became a group of «${course.title}».`)
    }
    const saved = await upsert(
      'courses',
      keep ? { id: { equals: keep.id } } : { slug: { equals: course.slug } },
      {
        // «Провежда се» is the office's switch: the fixture's value (what runs by the client's
        // word of 11.12.2026; the eight IT courses hidden, Trello #62) is given to a new course
        // only, never written over an existing one.
        ...(keep ? withoutAvailability(course.data) : course.data),
        // The fixtures keep the approved list's categories; stored, «exams» and «vouchers» are
        // checkboxes on a programme branch (docs/admin-redesign.md, decision 4).
        ...storedCategory(course.data as Parameters<typeof storedCategory>[0]),
        // The level, the entry level and the card's tag are choices since v0.89.0.
        ...storedLevels(course.data),
        // The profession is required on the first save, including a clean import.
        ...qualifications.get(course.slug),
        slug: course.slug,
        legacyUrl: null,
        _status: 'published',
      },
    )
    // Its groups are records of their own (the groups collection), matched on the old entry's
    // address. The fixtures keep the old entry's field names.
    for (const { office, label: groupName, startDate, endDate, legacyUrl, ...group } of course.groups) {
      // A dry run's course that doesn't exist yet has no id to hang a group on.
      if (!saved?.id) {
        tally.add('groups', 'created')
        continue
      }
      const { price, currency, priceLabel, days, hours, ...fields } = group as typeof group & {
        days?: string
        hours?: string
      }
      // The old site's words («базова цена» …) as the choice they name (v0.95.1).
      const label = priceLabelOf(typeof priceLabel === 'string' ? priceLabel : undefined)
      // A group the client gave after the import has no old address: it is its course's group
      // with that start (the farmers' two of January 2027, 11.12.2026).
      // A group imported before its old URL was known (course 65) already has this date.
      const byDate: Where = { and: [{ course: { equals: saved.id } }, { start: { equals: startDate } }] }
      const which: Where = legacyUrl
        ? {
            or: [
              { legacyUrl: { equals: legacyUrl } },
              { and: [byDate, { legacyUrl: { exists: false } }] },
            ],
          }
        : byDate
      const record = await upsert('groups', which, (doc) => ({
        ...fields,
        // The old texts as a timetable since v0.91.0; a group without them keeps its own.
        ...(days || hours ? { schedule: readSchedule(days, hours) } : {}),
        course: saved.id,
        // From v0.96.0 to v0.104.0 the price's label was written as the group's name
        // («wholeCourse» …): a group without a name of its own loses it.
        ...(groupName ? { name: groupName } : isPriceLabel(doc?.name) ? { name: null } : {}),
        start: startDate,
        ...(endDate ? { end: endDate } : {}),
        ...(office === 'courses' && coursesOffice ? { office: coursesOffice } : {}),
        ...(legacyUrl ? { legacyUrl } : {}),
      }))
      // The old entry's price is the group's own price (the prices collection).
      if (typeof price !== 'number') continue
      // A dry run's group that doesn't exist yet has no id to hang a price on.
      if (!record?.id) {
        tally.add('prices', 'created')
        continue
      }
      await upsert('prices', { group: { equals: record.id } }, {
        course: saved.id,
        group: record.id,
        price,
        currency: currency ?? 'EUR',
        ...(label ? { label } : {}),
      })
    }
  }
}

// ── 6. Language pages ───────────────────────────────────────────────────────
// One per language and audience on the English template (the user, 02.11.2026). Pages from the
// approved Figma copy (English, Bulgarian: no old address) stay as they are.
console.log(`6/8 Language pages (${fixtures.languagePages.length})…`)

// A textbook system or certificate is one record that several pages share, so it's written
// once, with the last page's values (as the import always did); pages that word it differently
// are reported.
const shared = {
  'textbook-systems': new Map<string, Data>(),
  certificates: new Map<string, Data>(),
}
for (const page of fixtures.languagePages) {
  const entries = [
    ...(page.systems ?? []).map(({ levels, strip, ...system }) => ({
      collection: 'textbook-systems' as const,
      data: { ...system, levels: levels.map((level) => ({ level })), ...(strip ? { strip } : {}) },
    })),
    ...(page.certificates ?? []).map((certificate) => ({
      collection: 'certificates' as const,
      data: certificate as Data,
    })),
  ]
  for (const { collection, data } of entries) {
    const name = String(data.name)
    const before = shared[collection].get(name)
    if (before && !same(data, before))
      report.pages.push(
        `«${name}» is worded differently on ${page.language} ${page.audience}; one record, its values: ${JSON.stringify(
          Object.fromEntries(
            Object.entries(data).filter(([key, value]) => !same(value, before[key])),
          ),
        )}.`,
      )
    shared[collection].set(name, data)
  }
}
const sharedIds = new Map<string, number>()
for (const [collection, records] of Object.entries(shared))
  for (const [name, data] of records) {
    const doc = await upsert(
      collection as Collection,
      { name: { equals: name } },
      {
        ...data,
        _status: 'published',
      },
    )
    sharedIds.set(`${collection}:${name}`, doc.id)
  }

function languagePageData(page: LanguagePageFixture) {
  const levelTest = levelTestFor(page.language, page.audience)
  const systems = (page.systems ?? []).map(({ name }) => sharedIds.get(`textbook-systems:${name}`)!)
  const certificates = (page.certificates ?? []).map(({ name }) =>
    sharedIds.get(`certificates:${name}`)!,
  )
  const sections = [
    page.features?.length && {
      blockType: 'features',
      heading: 'Как можете да учите',
      items: page.features,
    },
    systems.length && {
      blockType: 'textbookSystems',
      heading: page.systemsBlock?.heading ?? 'Учебни системи и нива',
      lead: page.systemsBlock?.lead,
      systems,
      ...(page.systemsBlock?.linkLabel
        ? { link: { label: page.systemsBlock.linkLabel, destination: 'levelTest' } }
        : {}),
      columns: 'two',
    },
    certificates.length && {
      blockType: 'certificates',
      heading: page.certificatesBlock?.heading ?? 'Сертификати',
      lead: page.certificatesBlock?.lead,
      certificates,
    },
    page.faq?.length && {
      blockType: 'faq',
      heading: 'Често задавани въпроси',
      items: page.faq.map(({ question, answer }) => ({
        question,
        answer: richText(
          answer.map((part) =>
            typeof part === 'string'
              ? part
              : { text: part.text, url: destinations[part.destination as Destination].href },
          ),
        ),
      })),
    },
  ].filter(Boolean)
  return {
    title: `${page.hero.heading} за ${page.audience === 'adults' ? 'възрастни' : 'ученици'}`,
    type: 'language',
    language: page.language,
    audience: page.audience,
    hero: {
      heading: page.hero.heading,
      highlight: page.hero.highlight,
      lead: page.hero.lead,
      ctas: [
        { label: 'Виж предстоящите курсове', destination: 'languageCourses' },
        { label: 'Направи входния тест', destination: 'levelTest' },
      ],
    },
    upcoming: {
      heading: page.coursesHeading,
      linkLabel: `Всички к${page.coursesHeading.slice(1)}`,
    },
    ...(page.notebook ? { notebook: page.notebook } : {}),
    sections,
    // The free entry-level test (Trello #81): German for adults.
    ...(levelTest ? { levelTest } : {}),
    legacyUrl: page.oldUrl,
    _status: 'published',
  }
}

for (const page of fixtures.languagePages) {
  const key: Where = {
    and: [
      { type: { equals: 'language' } },
      { language: { equals: page.language } },
      { audience: { equals: page.audience } },
    ],
  }
  const existing = await payload.find({
    collection: 'programs',
    where: key,
    limit: 1,
    depth: 0,
    draft: true,
  })
  if (existing.docs[0] && !existing.docs[0].legacyUrl) {
    tally.add('programs', 'skipped')
    report.pages.push(`${page.language} ${page.audience}: the page from Figma stays.`)
    continue
  }
  await upsert('programs', key, languagePageData(page))
  if (page.hidden.length)
    report.pages.push(
      `${routes.languageProgram(page.language, page.audience as 'students')}: no content for ${page.hidden.join(', ')} (hidden).`,
    )
}

// ── 7. Translation languages ────────────────────────────────────────────────
// Only into an empty list, so the client's own edits stay.
console.log('7/8 Translation languages…')
{
  // The list of the «Преводи и легализация» programme (the base seed makes the page); filled in
  // only while it's empty.
  const { docs } = await payload.find({
    collection: 'programs',
    where: { type: { equals: 'translations' } },
    locale: 'bg',
    depth: 0,
    draft: true,
    limit: 1,
  })
  const page = docs[0]
  const names = fixtures.translation.languages
  const have = (page?.translationLanguages ?? []).map((language) => language.name)
  if (!page) report.translation.push('No «Преводи и легализация» programme to hold the languages.')
  else if (!have.length && names.length)
    await payload.update({
      collection: 'programs',
      id: page.id,
      locale: 'bg',
      data: { translationLanguages: names.map((name) => ({ name })) } as never,
    })
  else {
    tally.add('programs', 'skipped')
    if (have.join() !== names.join())
      report.translation.push(
        `The CMS lists ${have.join(', ')}; the old site ${names.join(', ')}. The CMS's list stays.`,
      )
  }
}

// ── 8. Funded projects ──────────────────────────────────────────────────────
// The old «Проекти» page (Trello #37): the four finished projects, with Figma's cards, and the old
// page's text, documents, disclaimer and logo strip for every project. Only into empty fields, so
// what the client has written stays; the two current projects are the base seed's.
console.log(`8/8 Funded projects (${fixtures.fundedProjects.length})…`)
const emptyText = (value: unknown) =>
  isEmpty(value) ||
  (typeof value === 'object' && !plainText((value as { root: Parameters<typeof plainText>[0] }).root ?? {}).trim())
for (const project of fixtures.fundedProjects) {
  const found = await payload.find({
    collection: 'funded-projects',
    where: { title: { equals: project.title } },
    limit: 1,
    depth: 0,
    draft: true,
    locale: 'bg',
  })
  const doc = found.docs[0] as unknown as Doc | undefined
  if (!doc && !project.card) {
    report.projects.push(`«${project.title}» isn't in the CMS (the base seed makes it): its details from the old page wait for it.`)
    continue
  }
  const documents = project.documents.flatMap(({ title, filename }) => {
    const id = documentIds.get(filename)
    if (id === undefined) report.projects.push(`«${project.title}»: document ${filename} wasn't uploaded.`)
    return id === undefined ? [] : [{ title, file: { relationTo: 'media', value: id } }]
  })
  const logoStrip = project.logoStrip
    ? (
        await uploadFile(
          {
            path: new URL(project.logoStrip.filename, seedMediaDir),
            name: project.logoStrip.filename,
            mimetype: project.logoStrip.mimetype,
          },
          { alt: project.logoStrip.alt, kind: 'logo', altReviewed: false },
        )
      ).id
    : undefined
  const details: Data = {
    ...(project.description && emptyText(doc?.description) ? { description: project.description } : {}),
    ...(documents.length && isEmpty(doc?.documents) ? { documents } : {}),
    ...(project.disclaimer && isEmpty(doc?.disclaimer) ? { disclaimer: project.disclaimer } : {}),
    ...(logoStrip !== undefined && isEmpty(doc?.logoStrip) ? { logoStrip } : {}),
  }
  for (const line of project.dropped)
    report.projects.push(`«${project.title}»: left out «${line}» (the old page's, for a project that has ended).`)
  if (!doc) {
    await payload.create({
      collection: 'funded-projects',
      locale: 'bg',
      data: {
        title: project.title,
        stage: 'finished',
        code: project.card!.code,
        facts: project.card!.facts,
        ...details,
        _status: 'published',
      } as never,
    })
    continue
  }
  if (!Object.keys(details).length) {
    tally.add('funded-projects', 'skipped')
    continue
  }
  tally.detail = Object.keys(details).join(', ')
  await payload.update({
    collection: 'funded-projects',
    id: doc.id,
    locale: 'bg',
    data: { ...details, _status: doc._status } as never,
  })
}
if (!fixtures.fundedProjects.some((project) => !project.logoStrip && project.card))
  report.projects.push('Every finished project has its logo strip.')
else
  report.projects.push(
    ...fixtures.fundedProjects
      .filter((project) => project.card && !project.logoStrip)
      .map((project) => `«${project.title}»: no logo strip on the old page (it shows a photo there); the card has none.`),
  )

// ── Counts ──────────────────────────────────────────────────────────────────
const rows = [...tally.counts].sort(([a], [b]) => a.localeCompare(b))
const width = Math.max(...rows.map(([name]) => name.length), 10)
const pad = (value: string | number, n = 9) => String(value).padStart(n)
console.log(`\n${dryRun ? 'Would write' : 'Written'} (${tally.planned.length}):`)
for (const line of tally.planned) console.log(`  ${line}`)
console.log(`\nCounts${dryRun ? ' (dry run: nothing was written)' : ''}:`)
console.log(
  `  ${'collection'.padEnd(width)} ${pad('created')} ${pad('updated')} ${pad('skipped')}${rows.some(([, c]) => c.deleted) ? pad('deleted') : ''}`,
)
for (const [name, c] of rows)
  console.log(
    `  ${name.padEnd(width)} ${pad(c.created)} ${pad(c.updated)} ${pad(c.skipped)}${rows.some(([, r]) => r.deleted) ? pad(c.deleted) : ''}`,
  )

// ── Missing fields ──────────────────────────────────────────────────────────
// What the sources don't give: left empty (hidden on the site) and listed for the client.
const notes = fixtures.notes
const lines: string[] = []
const section = (title: string, items: string[], empty = 'none') => {
  lines.push(`\n${title} (${items.length})${items.length ? ':' : `: ${empty}`}`)
  for (const item of items) lines.push(`  - ${item}`)
}

const free = (course: Fixtures['courses'][number]) => Boolean(course.data.free)
section('Courses without a level bubble (the old site gives none)', notes.noLevel)
section(
  'Courses without a date (shown as «Няма насрочена дата»)',
  fixtures.courses.filter((course) => !course.groups.length).map((course) => course.title),
)
section(
  'Groups without a price (shown as «Попитайте»)',
  fixtures.courses.flatMap((course) =>
    free(course)
      ? []
      : course.groups
          .filter((group) => isEmpty(group.price))
          .map((group) => `${course.title}${group.label ? `, ${String(group.label)}` : ''}`),
  ),
)
section('Group end dates estimated (the old site gives none)', notes.ends)
section('Prices as written and as imported', notes.prices)
section(
  'News without a cover (the no-image state)',
  covered === fixtures.news.length
    ? []
    : [
        `${fixtures.news.length - covered} of ${fixtures.news.length} (Figma's covers: ${figmaCovers.size}; picked in seed/news-covers.json: ${newsCovers.covers.length})`,
        ...newsCovers.without.map(
          (article) => `/News/${article.legacyId} «${article.title}»: ${article.reason}`,
        ),
      ],
)
section('News without a date (not imported: the date is required)', notes.newsWithoutDate)
section('News with images inside the text (left out: no design for them)', notes.newsTextImages)
section(
  'Documents the old site no longer serves (their links were removed)',
  notes.documentsMissing,
)
section(
  "Documents with personal data, not in the repository (their links were removed; the client's call whether they go back)",
  notes.documentsWithheld,
)

const programmes = await payload.find({
  collection: 'teacher-programmes',
  depth: 0,
  pagination: false,
  draft: true,
})
const programmeRows = programmes.docs.length ? programmes.docs : teacherProgrammes
const withoutHours = programmeRows.filter(
  (p) => !('hours' in p && p.hours) || !('credits' in p && p.credits),
)
section(
  "Teachers' programmes without hours or credits",
  withoutHours.length === programmeRows.length
    ? [`all ${programmeRows.length}: neither Figma nor the old site gives them per programme`]
    : withoutHours.map((p) => `${p.number} ${p.title}`),
)
const legal = await payload.find({ collection: 'legal-pages', depth: 0, draft: true })
section(
  'Policies without «Последна актуализация»',
  legal.docs.length
    ? legal.docs.filter((doc) => !doc.updatedOn).map((doc) => doc.title)
    : ['privacy, cookies (the base seed leaves the date empty)'],
)
const drafts = await payload.count({
  collection: 'media',
  where: { altReviewed: { equals: false } },
})
section(
  'Media with alt text to review («Алт текстът е проверен» off)',
  drafts.totalDocs ? [`${drafts.totalDocs} files`] : [],
)
section(
  'Edited in the admin, so kept as edited (the old site says otherwise; update them by hand if needed)',
  report.edited,
)
section('Old site vs the CMS (ЦПО and teachers)', report.live)
section('Covers', report.covers)
section('Courses merged', report.courses)
section('Language pages', report.pages)
section('Translation languages', report.translation)
section('Funded projects', report.projects)
section('Old dated entries not in the approved list (not imported)', notes.unlistedEntries)
section('Approved groups whose old entry is gone', notes.missingEntries)
section('Old pages that had photos (none imported: ask the client)', notes.pagesWithPhotos)

console.log(`\nMissing or estimated: left empty, never made up; ask the client.${lines.join('\n')}`)
process.exit(0)
