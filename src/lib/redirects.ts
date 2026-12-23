import {
  anchors,
  audiences,
  audienceSegments,
  audienceValues,
  devRoutes,
  hasLanguagePage,
  type Language,
  languages,
  languageValues,
  queryParams,
  routes,
  segments,
} from './routes'

// The old site's addresses (docs/content-import.md § 5): one 301 straight to the new page, matched
// without regard to case or a trailing slash. These are the fixed patterns; the `redirects`
// collection adds the rest (each news article from the import, and any added by hand). Unknown
// addresses get the real 404 page, never the homepage.

/** An address as the old site's links may spell it: lowercase, no trailing slash, decoded. */
export function normalizePath(pathname: string): string {
  let path = pathname
  try {
    path = decodeURI(pathname)
  } catch {}
  path = path.toLowerCase().replace(/\/+$/, '')
  return path.startsWith('/') ? path || '/' : `/${path}`
}

// The old language pages' addresses (scripts/import/out/inventory.json, 02.11.2026). The
// students' pages are now the new pages themselves (Trello #30); the adults' had «educations» in
// their path and «french-language-adults», fixed in the new addresses.
const oldLanguages: Record<string, Exclude<Language, 'russian'>> = {
  'english-language': 'english',
  'german-language': 'german',
  'french-language-adults': 'french',
  'spanish-language': 'spanish',
  'italian-language': 'italian',
  'bulgarian-language': 'bulgarian',
}

const languagesRoot = `/${segments.languages}`
const students = `${languagesRoot}/${audienceSegments.students}`
const adults = `${languagesRoot}/${audienceSegments.adults}`
const oldAdults = `${languagesRoot}/language-educations-for-adults`
const certificates = `${routes.languageProgram('english', 'adults')}#${anchors.certificates}`
const studentsListing = routes.courses({ tab: 'students' })
const adultsListing = routes.courses({ tab: 'adults' })

/** The fixed map, old (normalized) → new. No source is a page of the new site (unit test). */
export const staticRedirects: Record<string, string> = Object.fromEntries([
  ...Object.entries(oldLanguages).map(([old, language]) => [
    `${oldAdults}/${old}`,
    routes.languageProgram(language, 'adults'),
  ]),
  // The section pages without a page of their own: the language course listing.
  [languagesRoot, routes.courses()],
  [students, studentsListing],
  [adults, adultsListing],
  [oldAdults, adultsListing],
  // Open items (docs/decisions.md): the proposed targets.
  [`${students}/language-certificates`, certificates],
  [`${oldAdults}/language-certificates`, certificates],
  [`${oldAdults}/accreditation-of-language-skills`, certificates],
  [`${students}/entry-level-tests`, routes.contact('test-za-nivo')],
  [`${oldAdults}/entry-level-tests-for-adults`, routes.contact('test-za-nivo')],
  [`/${segments.vocational}`, routes.professions()],
  ['/translations/document-translations', routes.translations()],
  ['/translations/interpreting', `${routes.translations()}#ustni-prevodi`],
  ['/translations/translations-price', routes.translations()],
  ['/translations/upload-new-translation-document', routes.contact('prevodi')],
  ['/about-us/our-history', routes.about('history')],
  ['/about-us/our-team', routes.about()],
  ['/about-us/standarts', routes.about('standards')],
  ['/about-us/documents', routes.about('documents')],
  ['/about-us/online-education', routes.about()],
  ['/about-us/learning', routes.about()],
])

/**
 * The transliterated addresses the new site had on staging until v0.35.0 (/kursove/…, /novini,
 * /ezitsi/angliyski/vazrastni …), to their pages now, path for path. Never indexed, but they may be
 * in bookmarks and the team's notes: kept until launch (docs/decisions.md).
 */
const transliterated: [string, string][] = [
  ...languages.flatMap((language) =>
    audiences
      .filter((audience) => hasLanguagePage(language, audience))
      .map((audience): [string, string] => [
        `/ezitsi/${languageValues[language]}/${audienceValues[audience]}`,
        routes.languageProgram(language, audience as never),
      ]),
  ),
  ['/profesionalno-obuchenie/profesii', routes.professions()],
  ['/profesionalno-obuchenie/pedagogicheski-spetsialisti', routes.teachers()],
  ['/profesionalno-obuchenie/zemedeltsi', routes.farmersProfession()],
  ['/kompyutarni-kursove', routes.computerCourses()],
  ['/kursove', `/${segments.courses}`],
  ['/novini', `/${segments.news}`],
  ['/vaucheri', routes.vouchers()],
  ['/kontakti', `/${segments.contact}`],
  ['/prevodi', routes.translations()],
  ['/za-nas', routes.about()],
  ['/poveritelnost', routes.privacy()],
  ['/biskvitki', routes.cookies()],
  ['/tarsene', `/${segments.search}`],
]

/** A staging address's page now (a course or an article keeps its slug), or undefined. */
export function fromTransliterated(path: string): string | undefined {
  for (const [old, now] of transliterated) {
    if (path === old) return now
    if (path.startsWith(`${old}/`)) return `${now}${path.slice(old.length)}`
  }
  return undefined
}

/** The old news listing's page parameter (?stranitsa=2) as it is now (?page=2). */
export function withCurrentQuery(search: string): string {
  return search.replace(/([?&])stranitsa=/, `$1${queryParams.page}=`)
}

/** Each pair of old three-article pages shares most stories with one six-article page. */
export function legacyNewsQuery(search: string): string {
  const params = new URLSearchParams(search)
  const pages = params.getAll(queryParams.page)
  if (pages.length !== 1 || !/^[1-9]\d?$/.test(pages[0]) || Number(pages[0]) > 68) return search
  const page = Math.ceil(Number(pages[0]) / 2)
  if (page === 1) params.delete(queryParams.page)
  else params.set(queryParams.page, String(page))
  return params.size ? `?${params}` : ''
}

/**
 * The old site's English copies (/en/…, some linked as /en/en/…) go to the Bulgarian page until
 * the English site exists: the address without its /en prefixes ('/' for /en itself).
 */
export function withoutEnglish(path: string): string {
  const stripped = path.replace(/^(\/en)+(?=\/|$)/, '')
  return stripped || '/'
}

// The pages of the new site, exactly as written: lowercase, no trailing slash.
const fixedPages = new Set<string>([
  routes.home(),
  routes.courses(),
  routes.vouchers(),
  routes.professions(),
  routes.teachers(),
  routes.farmers(),
  routes.computerCourses(),
  routes.translations(),
  routes.news(),
  routes.about(),
  `/${segments.contact}`,
  routes.privacy(),
  routes.projects(),
  routes.cookies(),
  `/${segments.search}`,
  ...languages.flatMap((language) =>
    audiences
      .filter((audience) => hasLanguagePage(language, audience))
      .map((audience) => routes.languageProgram(language, audience as never)),
  ),
  ...Object.values(devRoutes),
])
const itemRoots = [
  [routes.courses(), 'courses'],
  [routes.news(), 'news'],
  [routes.professions(), 'professions'],
] as const
export type ItemCollection = (typeof itemRoots)[number][1]
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** A page of the new site that is always there, as written. */
export function isFixedPage(pathname: string): boolean {
  return fixedPages.has(pathname)
}

/**
 * A course, profession or article by its slug, as written: its page while the record is shown.
 * Once it isn't (a merged profession, a changed slug), the address may be redirected by hand.
 */
export function itemPageOf(pathname: string): { collection: ItemCollection; slug: string } | null {
  for (const [root, collection] of itemRoots) {
    if (!pathname.startsWith(`${root}/`)) continue
    const slug = pathname.slice(root.length + 1)
    return slugPattern.test(slug) ? { collection, slug } : null
  }
  return null
}

/**
 * A page of the new site as written: a fixed page, or a course, profession or article by slug. Anything
 * else (another case, a trailing slash, an old address under a segment the new site shares, such
 * as /news/123/zaglavie) goes through the redirects.
 */
export function isSitePath(pathname: string): boolean {
  return isFixedPage(pathname) || itemPageOf(pathname) !== null
}
