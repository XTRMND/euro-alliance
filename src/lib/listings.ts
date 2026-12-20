import {
  type CourseState,
  type SiteCourse,
  compareCourses,
  courseState,
  currentGroups,
  withStates,
} from './course-state'
import { hasProfession } from './professions'
import {
  courseAudienceSegments,
  courseCategories,
  courseFilterValues,
  courseFormatSegments,
  type Language,
  languageValues,
  languageViewQuery,
  languages,
  queryParams,
  routes,
} from './routes'

// «Езици» (80:880 / 116:557, at /courses, Trello #39): tabs (one at a time) and a row of language
// chips, a sort and «Покажи още», all in the address, so the server renders any view and the page
// works without scripts. A tab or a chip that would show nothing isn't offered. «Професионално
// обучение» (236:3667 / 249:3659, Trello #67) lists professions instead: professionsOverview.

export const listingPageSize = 12

export type ListingSort = 'soonest' | 'price'

/** «Изпити» has no tab of its own: it shows only while its old link (?kategoria=…) is open. */
export const languageTabs = ['all', 'students', 'adults', 'voucher', 'online', 'exams'] as const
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
        : all(params, queryParams.funding).includes(courseFilterValues.voucher)
          ? 'voucher'
          : all(params, queryParams.format).includes(courseFormatSegments.online)
            ? 'online'
            : 'all'
  const wanted = all(params, queryParams.language)
  return {
    tab,
    chip: languages.find((language) => wanted.includes(languageValues[language])),
    ...shared(params),
  }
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

const languageTabMatches = (course: SiteCourse, tab: LanguageTab, today: string): boolean => {
  switch (tab) {
    case 'students':
    case 'adults':
      return course.audience === tab
    case 'voucher':
      return Boolean(course.voucherEligible)
    case 'online':
      // Its own format or one of its current groups', as the old listing's format filter.
      return [
        course.format,
        ...currentGroups(course, today).map(({ group }) => group.format),
      ].includes('online')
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
  const inTab = base.filter((course) => languageTabMatches(course, filters.tab, today))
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
        (tab !== 'exams' && inChip.some((course) => languageTabMatches(course, tab, today))),
    ),
    chips: chipLanguages.filter(
      (language) =>
        language === filters.chip || inTab.some((course) => course.language === language),
    ),
  }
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
