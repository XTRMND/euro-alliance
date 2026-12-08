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
  professionTabValues,
  professionViewQuery,
  queryParams,
  routes,
} from './routes'

// The two course listings (Trello #39): «Езици» (80:880 / 116:557, at /courses) and «Професии»
// (236:3667 / 249:3659, at the professions' address), one template with two configurations. Each
// has tabs (one at a time) and a row of chips (a language, or a direction), a sort and «Покажи
// още», all in the address, so the server renders any view and the page works without scripts.
// A tab or a chip that would show nothing isn't offered.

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

export const professionTabs = ['all', 'free', 'whole', 'part'] as const
export type ProfessionTab = (typeof professionTabs)[number]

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

/** «Професии» from the address: ?vid=bezplatni&napravlenie=081. */
export function parseProfessionFilters(params: SearchParams): ListingFilters<ProfessionTab> {
  const wanted = all(params, queryParams.listingTab)[0]
  const direction = all(params, queryParams.direction)[0]
  return {
    tab:
      (['free', 'whole', 'part'] as const).find((tab) => professionTabValues[tab] === wanted) ??
      'all',
    chip: direction && /^\d{1,4}$/.test(direction) ? direction : undefined,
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

export function professionQuery(filters: Partial<ListingFilters<ProfessionTab>>): string {
  return withShared(professionViewQuery({ tab: filters.tab, direction: filters.chip }), filters)
}

function withShared(query: URLSearchParams, filters: Partial<ListingFilters<string>>): string {
  if (filters.sort === 'price') query.set(queryParams.sort, courseFilterValues.sortPrice)
  if (filters.shown && filters.shown > listingPageSize)
    query.set(queryParams.shown, String(filters.shown))
  const text = query.toString()
  return text ? `?${text}` : ''
}

type ListedProfession = { id: number; directionCode: string; directionName: string }

const professionId = (course: Pick<SiteCourse, 'profession'>) =>
  course.profession && typeof course.profession === 'object'
    ? course.profession.id
    : (course.profession ?? null)

/** The courses of «Езици»: everything under the languages branch (exam preparation included). */
export const isLanguageCourse = (course: Pick<SiteCourse, 'category'>) =>
  course.category === 'languages'

/** The courses of «Професии»: the ЦПО's and the farmers', each under its profession. */
export const isProfessionCourse = (course: Pick<SiteCourse, 'category' | 'profession'>) =>
  hasProfession(course.category) && professionId(course) !== null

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

const professionTabMatches = (course: SiteCourse, tab: ProfessionTab): boolean =>
  tab === 'free' ? Boolean(course.free) : tab === 'all' ? true : course.scope === tab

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

/** «Професии»: the tab and the direction narrow each other; chips in the directions' order. */
export function professionListing<C extends SiteCourse>(
  courses: C[],
  professions: ListedProfession[],
  filters: ListingFilters<ProfessionTab>,
  today: string,
): Listing<C, ProfessionTab> {
  const direction = (course: C) =>
    professions.find((profession) => profession.id === professionId(course))?.directionCode
  const base = courses.filter((course) => isProfessionCourse(course) && direction(course))
  const inTab = base.filter((course) => professionTabMatches(course, filters.tab))
  const inChip = filters.chip ? base.filter((course) => direction(course) === filters.chip) : base
  const matching = inTab.filter((course) => !filters.chip || direction(course) === filters.chip)
  const docs = sorted(matching, filters.sort, today)
  const codes = [...new Set(professions.map((profession) => profession.directionCode))]
  return {
    docs: docs.slice(0, filters.shown),
    total: docs.length,
    tabs: professionTabs.filter(
      (tab) => tab === filters.tab || inChip.some((course) => professionTabMatches(course, tab)),
    ),
    chips: codes.filter(
      (code) => code === filters.chip || inTab.some((course) => direction(course) === code),
    ),
  }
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
