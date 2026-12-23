import {
  type CourseState,
  type SiteCourse,
  compareCourses,
  courseState,
  withStates,
} from './course-state'
import { hasProfession } from './professions'
import {
  type Audience,
  courseAudienceSegments,
  courseCategories,
  courseFilterValues,
  type Language,
  languageValues,
  languageViewQuery,
  languages,
  queryParams,
  routes,
} from './routes'

// «Езикови курсове» (at /courses): since v0.99.0 the languages, as «Професионално обучение»
// (236:3667 / 249:3659, Trello #67) lists professions: a card for each language with a course
// happening, and every language page in rows (languageOverview). Its audience tabs narrow the
// cards. «Изпити и сертификати» is still the course listing of Trello #39 (80:880 / 116:557): a
// row of language chips, a sort and «Покажи още», all in the address, so the server renders any
// view and the page works without scripts. A tab or a chip that would show nothing isn't offered.

export const listingPageSize = 12

export type ListingSort = 'soonest' | 'price'

/** «Изпити» has no tab of its own: it shows only while its old link (?kategoria=…) is open. */
export const languageTabs = ['all', 'students', 'adults', 'exams'] as const
export type LanguageTab = (typeof languageTabs)[number]

/** The language chips in the frame's order (621:6420): Bulgarian last. */
export const chipLanguages: Language[] = [
  'english',
  'german',
  'french',
  'italian',
  'spanish',
  'russian',
  'bulgarian',
]

export type ListingFilters<Tab extends string> = {
  tab: Tab
  /** A language, or a direction's code. */
  chip?: string
  sort: ListingSort
  /** How many courses are shown: a multiple of the page size. */
  shown: number
}

type SearchParams = Record<string, string | string[] | undefined>

const all = (params: SearchParams, name: string): string[] => {
  const value = params[name]
  return value === undefined ? [] : Array.isArray(value) ? value : [value]
}

const shared = (params: SearchParams) => {
  const shown = Number.parseInt(all(params, queryParams.shown)[0] ?? '', 10)
  return {
    sort: (all(params, queryParams.sort)[0] === courseFilterValues.sortPrice
      ? 'price'
      : 'soonest') as ListingSort,
    shown:
      Number.isFinite(shown) && shown > listingPageSize
        ? Math.min(Math.ceil(shown / listingPageSize) * listingPageSize, 20 * listingPageSize)
        : listingPageSize,
  }
}

/** «Езици» from the address: the old listing's parameters, so its links keep their meaning. */
export function parseLanguageFilters(params: SearchParams): ListingFilters<LanguageTab> {
  const audience = all(params, queryParams.audience)
  const tab: LanguageTab = all(params, queryParams.category).includes(courseCategories.exams)
    ? 'exams'
    : audience.includes(courseAudienceSegments.students)
      ? 'students'
      : audience.includes(courseAudienceSegments.adults)
        ? 'adults'
        : 'all'
  const wanted = all(params, queryParams.language)
  return {
    tab,
    chip: languages.find((language) => wanted.includes(languageValues[language])),
    ...shared(params),
  }
}

/** A language's page in the listing: it has one for each audience it's taught to. */
export type LanguagePage = { language: Language; audience: Audience }

/**
 * Where an old view of the listing has gone (v0.99.0): «С ваучер» to «Обучение с ваучери», which
 * lists those courses, and a language (outside «Изпити и сертификати») to its page, on the tab's
 * audience when it has one there. Null: the view is the listing's (an old «Онлайн» is «Всички»).
 */
export function languageListingMove(params: SearchParams, pages: LanguagePage[]): string | null {
  if (all(params, queryParams.funding).includes(courseFilterValues.voucher))
    return routes.vouchers()
  const { tab, chip } = parseLanguageFilters(params)
  if (tab === 'exams' || !chip) return null
  const page = languagePageFor(chip as Language, tab, pages)
  return page ? routes.languageProgram(page.language, page.audience as 'students') : null
}

/** A language's page for a tab: its audience's, else adults', else students'. */
function languagePageFor(
  language: Language,
  tab: LanguageTab,
  pages: LanguagePage[],
  /** Audiences to prefer, in order, before the tab's default. */
  prefer: Audience[] = [],
): LanguagePage | undefined {
  const order: Audience[] =
    tab === 'students' || tab === 'adults' ? [tab] : [...prefer, 'adults', 'students']
  for (const audience of order) {
    const page = pages.find((p) => p.language === language && p.audience === audience)
    if (page) return page
  }
  return undefined
}

/** The query of a listing's view, defaults left out. */
export function languageQuery(filters: Partial<ListingFilters<LanguageTab>>): string {
  return withShared(
    languageViewQuery({
      tab: filters.tab,
      language: languages.find((language) => language === filters.chip),
    }),
    filters,
  )
}

function withShared(query: URLSearchParams, filters: Partial<ListingFilters<string>>): string {
  if (filters.sort === 'price') query.set(queryParams.sort, courseFilterValues.sortPrice)
  if (filters.shown && filters.shown > listingPageSize)
    query.set(queryParams.shown, String(filters.shown))
  const text = query.toString()
  return text ? `?${text}` : ''
}

const professionId = (course: Pick<SiteCourse, 'profession'>) =>
  course.profession && typeof course.profession === 'object'
    ? course.profession.id
    : (course.profession ?? null)

/** The courses of «Езици»: everything under the languages branch (exam preparation included). */
export const isLanguageCourse = (course: Pick<SiteCourse, 'category'>) =>
  course.category === 'languages'

const languageTabMatches = (course: SiteCourse, tab: LanguageTab): boolean => {
  switch (tab) {
    case 'students':
    case 'adults':
      return course.audience === tab
    case 'exams':
      return Boolean(course.examPrep)
    default:
      return true
  }
}

type Stated<C> = { course: C; state: CourseState }

const priceOf = ({ state }: Stated<unknown>) =>
  state.pricing === 'free' ? 0 : (state.price?.price ?? Number.POSITIVE_INFINITY)

const sorted = <C extends SiteCourse>(courses: C[], sort: ListingSort, today: string): C[] => {
  const listed = withStates(courses, today)
  if (sort === 'price') listed.sort((a, b) => priceOf(a) - priceOf(b) || compareCourses(a, b))
  return listed.map(({ course }) => course)
}

export type Listing<C, Tab extends string, Chip extends string = string> = {
  docs: C[]
  total: number
  /** The tabs that show something with the chosen chip; the chosen tab always. */
  tabs: Tab[]
  /** The chips that show something in the chosen tab; the chosen chip always. */
  chips: Chip[]
}

/** «Езици»: the tab and the language narrow each other; chips in the site's language order. */
export function languageListing<C extends SiteCourse>(
  courses: C[],
  filters: ListingFilters<LanguageTab>,
  today: string,
): Listing<C, LanguageTab, Language> {
  // Only courses that are happening, with an upcoming or a running group (the user, 07.12.2026):
  // one without a date keeps its page but isn't listed.
  const base = courses.filter(
    (course) => isLanguageCourse(course) && courseState(course, today).status !== 'none',
  )
  const inTab = base.filter((course) => languageTabMatches(course, filters.tab))
  const inChip = filters.chip ? base.filter((course) => course.language === filters.chip) : base
  const matching = inTab.filter((course) => !filters.chip || course.language === filters.chip)
  const docs = sorted(matching, filters.sort, today)
  return {
    docs: docs.slice(0, filters.shown),
    total: docs.length,
    tabs: languageTabs.filter(
      (tab) =>
        tab === filters.tab ||
        // «Изпити» only while it's the open view.
        (tab !== 'exams' && inChip.some((course) => languageTabMatches(course, tab))),
    ),
    chips: chipLanguages.filter(
      (language) =>
        language === filters.chip || inTab.some((course) => course.language === language),
    ),
  }
}

/** The views of the languages' overview: the audience tabs («Изпити» is the course listing). */
export type OverviewTab = Exclude<LanguageTab, 'exams'>

/** A language with a course happening in the view: its card. */
export type LanguageCard = {
  language: Language
  /** The page the card opens: the view's audience, else adults' when they have a course. */
  page: LanguagePage
  /** The audiences with a course, in the order of the page's switch (adults first). */
  audiences: Audience[]
  /** Its courses happening in the view. */
  courses: number
}

/** A row of «Всички езици»: a language page and its courses happening, whatever the tab. */
export type LanguageRow = LanguagePage & { courses: number }

export type LanguagesOverview = {
  cards: LanguageCard[]
  /** Every language page by audience, adults first, a column each («Всички езици»). */
  columns: { audience: Audience; pages: LanguageRow[] }[]
}

const audienceOrder: Audience[] = ['adults', 'students']

/**
 * «Езикови курсове» (v0.99.0, the user: «it should work how the professions work»): a card for
 * each language with a course happening (an upcoming or a running group), in the frame's order of
 * the languages, counting its courses in the view; the audience tabs narrow the cards. A course
 * counts only where its language has a page for its audience. Every language page, with a course
 * or without, is a row under its audience, whatever the tab, as «Лицензирани професии» lists every
 * profession, with its own courses happening (a row with one says «Записване», 23.12.2026).
 */
export function languageOverview<C extends SiteCourse>(
  courses: C[],
  pages: LanguagePage[],
  tab: OverviewTab,
  today: string,
): LanguagesOverview {
  const hasPage = (language: Language | null | undefined, audience: string | null | undefined) =>
    pages.some((page) => page.language === language && page.audience === audience)
  const dated = courses.filter(
    (course) =>
      isLanguageCourse(course) &&
      courseState(course, today).status !== 'none' &&
      hasPage(course.language, course.audience),
  )
  const happening = dated.filter((course) => languageTabMatches(course, tab))
  const cards = chipLanguages.flatMap((language): LanguageCard[] => {
    const own = happening.filter((course) => course.language === language)
    if (own.length === 0) return []
    const audiences = audienceOrder.filter((audience) =>
      own.some((course) => course.audience === audience),
    )
    const page = languagePageFor(language, tab, pages, audiences)
    return page ? [{ language, page, audiences, courses: own.length }] : []
  })
  const columns = audienceOrder
    .map((audience) => ({
      audience,
      pages: chipLanguages.flatMap((language) =>
        pages
          .filter((page) => page.language === language && page.audience === audience)
          .map((page) => ({
            ...page,
            courses: dated.filter(
              (course) => course.language === language && course.audience === audience,
            ).length,
          })),
      ),
    }))
    .filter((column) => column.pages.length > 0)
  return { cards, columns }
}

type OverviewProfession = {
  id: number
  code: string
  directionCode: string
  directionName: string
}

/** A direction of «Лицензирани професии», with its professions in the order of their codes. */
export type LicensedDirection<P> = { code: string; name: string; professions: P[] }

export type ProfessionsOverview<P> = {
  /** The professions with a course on the site, by code, each with its number of courses. */
  withCourses: { profession: P; courses: number }[]
  /** The computer courses on the site. */
  computerCourses: number
  /** Every profession, by direction, split into two columns of about the same height. */
  licensed: [LicensedDirection<P>[], LicensedDirection<P>[]]
}

const byCode = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })

/**
 * «Професионално обучение» (Trello #67): a profession with a course on the site (published and
 * running, its own switch on) gets a card. Every profession, with a course or without, is a row of
 * «Лицензирани професии», which the lead counts («всяка от 20-те»; the client, 20.12.2026). A
 * profession switched off with «Скрий напълно» isn't among `professions` at all. A course counts
 * under its profession whatever its programme (the farmers' are the ЦПО's too).
 */
export function professionsOverview<P extends OverviewProfession>(
  professions: P[],
  courses: Pick<SiteCourse, 'category' | 'profession'>[],
): ProfessionsOverview<P> {
  const counts = new Map<number, number>()
  for (const course of courses) {
    const id = hasProfession(course.category) ? professionId(course) : null
    if (id !== null) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  const ordered = [...professions].sort((a, b) => byCode(a.code, b.code))
  const directions: LicensedDirection<P>[] = []
  for (const profession of ordered) {
    const last = directions.at(-1)
    if (last?.code === profession.directionCode) last.professions.push(profession)
    else
      directions.push({
        code: profession.directionCode,
        name: profession.directionName,
        professions: [profession],
      })
  }
  return {
    withCourses: ordered.flatMap((profession) => {
      const count = counts.get(profession.id) ?? 0
      return count ? [{ profession, courses: count }] : []
    }),
    computerCourses: courses.filter((course) => course.category === 'computer').length,
    licensed: twoColumns(directions),
  }
}

/**
 * The professions open for enrolment (the user, 23.12.2026): those with a course that has a group
 * with a start date, upcoming or running. Their row says «Записване» and opens their courses; a
 * course without a date doesn't count, so its profession's row stays «Запитване».
 */
export function professionsEnrolling(courses: SiteCourse[], today: string): Set<number> {
  const ids = new Set<number>()
  for (const course of courses) {
    const id = hasProfession(course.category) ? professionId(course) : null
    if (id !== null && courseState(course, today).status !== 'none') ids.add(id)
  }
  return ids
}

/**
 * The directions in their order, split where the two columns come closest in height (a row per
 * profession and one per heading), as the frame's 041 + 073 | 081 + 101 + 103. A direction is
 * never split.
 */
export function twoColumns<D extends { professions: unknown[] }>(directions: D[]): [D[], D[]] {
  const height = (part: D[]) => part.reduce((sum, d) => sum + d.professions.length + 1, 0)
  let best = directions.length
  let bestHeight = height(directions)
  for (let split = 1; split < directions.length; split++) {
    const tallest = Math.max(height(directions.slice(0, split)), height(directions.slice(split)))
    if (tallest < bestHeight) {
      best = split
      bestHeight = tallest
    }
  }
  return [directions.slice(0, best), directions.slice(best)]
}

/**
 * A link of the old «Всички курсове» listing to another programme's category
 * (/courses?kategoria=kompyutarni-kursove): where that programme's courses are now, or null.
 */
export function legacyCategoryTarget(params: SearchParams): string | null {
  const wanted = all(params, queryParams.category)
  const moved: [keyof typeof courseCategories, string][] = [
    ['vocational', routes.professions()],
    ['farmers', routes.professions()],
    ['teachers', routes.teachers()],
    ['computer', routes.computerCourses()],
    ['vouchers', routes.vouchers()],
  ]
  return moved.find(([category]) => wanted.includes(courseCategories[category]))?.[1] ?? null
}
