// The URL scheme (docs/content-import.md § 4). Every internal link is built here. Route folders
// under src/app/(frontend) use the same segments; tests/unit/routes.test.ts keeps them in sync.
// The section pages live at the old site's addresses, lowercased (Trello #30, the user,
// 04.12.2026): /vouchers, /courses, /language-education/language-education-for-students/
// english-language …, with the old spelling fixed («language-educations-for-adults»,
// «french-language-adults»). Items keep transliterated slugs (/courses/angliyski-ezik-b2), and the
// query values stay transliterated (?ezik=angliyski, ?tema=kursove): `languageValues` and
// `audienceValues` below, not the path segments.

export const languages = [
  'english',
  'german',
  'french',
  'spanish',
  'italian',
  'bulgarian',
  'russian',
] as const
export type Language = (typeof languages)[number]

export const audiences = ['adults', 'students'] as const
export type Audience = (typeof audiences)[number]

/** Russian is taught to students only. */
export type AudienceFor<L extends Language> = L extends 'russian' ? 'students' : Audience

export function hasLanguagePage(language: Language, audience: Audience): boolean {
  return !(language === 'russian' && audience === 'adults')
}

/** A language in a query value (?ezik=angliyski, the course filters) and a translation pair. */
export const languageValues: Record<Language, string> = {
  english: 'angliyski',
  german: 'nemski',
  french: 'frenski',
  spanish: 'ispanski',
  italian: 'italianski',
  bulgarian: 'balgarski',
  russian: 'ruski',
}

/** An audience in a query value (?auditoria=vazrastni). */
export const audienceValues: Record<Audience, string> = {
  adults: 'vazrastni',
  students: 'uchenitsi',
}

/** A language page's last segment, as on the old site. */
export const languageSegments: Record<Language, string> = {
  english: 'english-language',
  german: 'german-language',
  french: 'french-language',
  spanish: 'spanish-language',
  italian: 'italian-language',
  bulgarian: 'bulgarian-language',
  russian: 'russian-language',
}

/** A language page's audience segment, as on the old site («educations» fixed for adults). */
export const audienceSegments: Record<Audience, string> = {
  adults: 'language-education-for-adults',
  students: 'language-education-for-students',
}

export const segments = {
  courses: 'courses',
  languages: 'language-education',
  vouchers: 'vouchers',
  vocational: 'professional-education',
  professions: 'professions-and-specialty',
  teachers: 'pedagogical-specialists',
  farmers: 'training-for-farmers',
  computerCourses: 'computer-education',
  translations: 'translations',
  news: 'news',
  about: 'about-us',
  contact: 'contact-us',
  /** Under About, where the old site's GDPR page was. */
  privacy: 'personal-data-gdpr',
  /** Under About, as on the old site (/About-us/Projects, Trello #37). */
  projects: 'projects',
  cookies: 'cookies',
  search: 'search',
} as const

export const queryParams = {
  /** The news listing's page, as the old site wrote it (/News?page=2). */
  page: 'page',
  topic: 'tema',
  search: 'q',
  /** The search page's tab (PR 18). */
  searchTab: 'vid',
  category: 'kategoria',
  /** Course listing filters (PR 9). */
  audience: 'auditoria',
  language: 'ezik',
  format: 'format',
  funding: 'finansirane',
  start: 'nachalo',
  sort: 'sortirane',
  shown: 'pokazani',
  /** The courses' state: upcoming, running or without a date (02.11.2026). */
  status: 'sastoyanie',
  /** The course a visitor enrols in, read by the contact wizard (PR 11). */
  course: 'kurs',
  /** The language pair of «Изпратете документ», read by the contact wizard (PR 11). */
  from: 'ot',
  to: 'na',
  /** The project open in the Projects page's dialog (Trello #37). */
  project: 'proekt',
  /** A profession the contact wizard's message names (its slug; Trello #67). */
  profession: 'profesia',
  /** A programme for teachers the contact wizard's message names (its code; Trello #68). */
  programme: 'programa',
  /** A profession page's degree tab, in lower case (?stepen=ii; Trello #27). */
  degree: 'stepen',
} as const

/** Course listing filters (/courses?kategoria=ezitsi&ezik=nemski …): URL values per option. */
export const courseCategories = {
  languages: 'ezitsi',
  exams: 'izpiti-i-sertifikati',
  vocational: 'profesionalno-obuchenie',
  vouchers: 'obuchenie-s-vaucheri',
  teachers: 'pedagogicheski-spetsialisti',
  farmers: 'obuchenie-za-zemedeltsi',
  computer: 'kompyutarni-kursove',
} as const
export type CourseCategory = keyof typeof courseCategories

export const courseAudienceSegments = { ...audienceValues, companies: 'firmi' } as const

export const courseFormatSegments = { 'in-person': 'prisastveno', online: 'onlayn' } as const

/** The old listing's state filter (02.11.2026); unused since the two listings (v0.45.0). */
export const courseStatusSegments = {
  upcoming: 'predstoyashti',
  running: 'v-hod',
  none: 'bez-data',
} as const

/** «С ваучер» and the sort orders, in the listings' addresses. */
export const courseFilterValues = {
  voucher: 'vaucher',
  sortSoonest: 'nay-skoro',
  sortPrice: 'tsena',
} as const

export const anchors = {
  certificates: 'sertifikati',
  /** «Как да се включите» on a profession's page: its steps and who can take part (Trello #27). */
  professionJoin: 'kak-da-se-vklyuchite',
  /** The Projects page's two carousels (Trello #37). */
  currentProjects: 'tekushti',
  finishedProjects: 'priklyucheni',
  /** The Translations page's two lists (Trello #48): the topics, and the kinds of interpreting. */
  writtenTranslations: 'pismeni-prevodi',
  interpreting: 'ustni-prevodi',
  /** The free entry-level test's ticket on an adults' language page (Trello #81). */
  levelTest: 'vhoden-test',
} as const

/** Location cards on the contact page. */
export const contactLocations = {
  plovdiv: 'plovdiv',
  sofia: 'sofia',
} as const
export type ContactLocation = keyof typeof contactLocations

/**
 * The About page's sections: the Subnav's items (189:349), transliterated, and the licences
 * (not in the subnav; nothing on the page links there since v0.39.0). «Екип» (`ekip`) and e-learning
 * (`elektronno-obuchenie`) are off the page since Trello #35.
 */
export const aboutSections = {
  history: 'istoria',
  standards: 'standarti',
  licences: 'litsenzi',
  documents: 'dokumenti',
  projects: 'proekti',
} as const
export type AboutSection = keyof typeof aboutSections

/** The contact wizard's topics in the address (?tema=kursove): src/lib/inquiries.ts. */
export const topicValues = {
  course: 'kursove',
  voucher: 'vaucheri',
  translation: 'prevodi',
  other: 'drugo',
} as const

/** Reference pages for development, served only with DEV_PAGES=true. */
export const devRoutes = {
  tokens: '/dev/tokens',
  components: '/dev/components',
  patterns: '/dev/patterns',
  visuals: '/dev/visuals',
  cards: '/dev/cards',
  course: '/dev/course',
  courseProfession: '/dev/course-profession',
  listingLanguages: '/dev/listing-languages',
  listingProfessions: '/dev/listing-professions',
  news: '/dev/news',
} as const

/**
 * A view of the «Езици» listing (/courses, Trello #39): one tab and one language, in the address
 * (docs/decisions.md). The parameters are the old listing's, so its links keep their meaning.
 */
export type LanguageListingView = {
  tab?: 'all' | 'students' | 'adults' | 'voucher' | 'online' | 'exams'
  language?: Language
}

export function languageViewQuery(view: LanguageListingView = {}): URLSearchParams {
  const query = new URLSearchParams()
  if (view.tab === 'exams') query.set(queryParams.category, courseCategories.exams)
  if (view.tab === 'students' || view.tab === 'adults')
    query.set(queryParams.audience, courseAudienceSegments[view.tab])
  if (view.tab === 'voucher') query.set(queryParams.funding, courseFilterValues.voucher)
  if (view.tab === 'online') query.set(queryParams.format, courseFormatSegments.online)
  if (view.language) query.set(queryParams.language, languageValues[view.language])
  return query
}

const withParams = (path: string, query: URLSearchParams) =>
  query.size ? `${path}?${query}` : path

function withQuery(path: string, name: string, value: string | undefined): string {
  return value ? `${path}?${new URLSearchParams({ [name]: value })}` : path
}

/** The slug of the farmers' profession, 081105 (the seed's). */
export const farmersProfessionSlug = 'agroekologia-i-rastitelna-zashtita'

export const routes = {
  home: () => '/',
  /** «Езици», the language courses' listing (Trello #39), on one of its tabs or languages. */
  courses: (view?: LanguageListingView) =>
    withParams(`/${segments.courses}`, languageViewQuery(view)),
  course: (slug: string) => `/${segments.courses}/${slug}`,
  languageProgram: <L extends Language>(language: L, audience: AudienceFor<L>) =>
    `/${segments.languages}/${audienceSegments[audience]}/${languageSegments[language]}`,
  vouchers: () => `/${segments.vouchers}`,
  /**
   * «Професионално обучение», the listing of the professions (Trello #67): cards for those with
   * courses, the licensed list for the rest.
   */
  professions: () => `/${segments.vocational}/${segments.professions}`,
  /** A profession's page, on one of its degrees' tabs (the first degree's without one). */
  profession: (slug: string, degree?: string) =>
    withQuery(
      `/${segments.vocational}/${segments.professions}/${slug}`,
      queryParams.degree,
      degree?.toLowerCase(),
    ),
  teachers: () => `/${segments.vocational}/${segments.teachers}`,
  /**
   * «Обучение за земеделци», the old address: no page of its own since v0.72.0 (Trello #62), it
   * leads to the farmers' profession (301).
   */
  farmers: () => `/${segments.vocational}/${segments.farmers}`,
  /**
   * The farmers' one overview: the page of their profession, «Агроекология и растителна защита»
   * (081105). Its slug is the seed's; a profession renamed in the admin keeps its address only
   * if its slug is left alone.
   */
  farmersProfession: () =>
    `/${segments.vocational}/${segments.professions}/${farmersProfessionSlug}`,
  computerCourses: () => `/${segments.computerCourses}`,
  translations: () => `/${segments.translations}`,
  news: (page = 1) =>
    withQuery(`/${segments.news}`, queryParams.page, page > 1 ? String(page) : undefined),
  newsArticle: (slug: string) => `/${segments.news}/${slug}`,
  about: (section?: AboutSection) =>
    section ? `/${segments.about}#${aboutSections[section]}` : `/${segments.about}`,
  /** `topic` preselects the contact wizard; PR 11 narrows it to the wizard's topics. */
  contact: (topic?: string, pair?: { from: string; to: string }) => {
    const path = withQuery(`/${segments.contact}`, queryParams.topic, topic)
    if (!pair) return path
    const query = new URLSearchParams({ [queryParams.from]: pair.from, [queryParams.to]: pair.to })
    return `${path}${path.includes('?') ? '&' : '?'}${query}`
  },
  /** An inquiry about a profession without a course: the wizard, its message naming it. */
  inquireProfession: (slug: string) =>
    `/${segments.contact}?${new URLSearchParams({
      [queryParams.topic]: topicValues.course,
      [queryParams.profession]: slug,
    })}`,
  /** An inquiry about a programme for teachers: the wizard on «Друго» (the teachers' page's
   *  topic), its subject naming the programme. */
  inquireProgramme: (code: string) =>
    `/${segments.contact}?${new URLSearchParams({
      [queryParams.topic]: topicValues.other,
      [queryParams.programme]: code,
    })}`,
  /** Enrolment in a course: the wizard on the courses topic, or the voucher topic. */
  enrol: (course: string, voucher = false) =>
    `/${segments.contact}?${new URLSearchParams({
      [queryParams.topic]: voucher ? topicValues.voucher : topicValues.course,
      [queryParams.course]: course,
    })}`,
  contactLocation: (location: ContactLocation) =>
    `/${segments.contact}#${contactLocations[location]}`,
  privacy: () => `/${segments.about}/${segments.privacy}`,
  /** The Projects page, or one project open in its dialog. */
  projects: (slug?: string) =>
    withQuery(`/${segments.about}/${segments.projects}`, queryParams.project, slug),
  cookies: () => `/${segments.cookies}`,
  search: (query?: string, tab?: SearchTab) => {
    const path = withQuery(`/${segments.search}`, queryParams.search, query)
    if (!tab || tab === 'all') return path
    return `${path}${path.includes('?') ? '&' : '?'}${queryParams.searchTab}=${searchTabs[tab]}`
  },
}

/** The search page's tabs and their values in the address (?vid=kursove). */
export const searchTabs = {
  all: 'vsichko',
  courses: 'kursove',
  pages: 'stranitsi',
  news: 'novini',
} as const

export type SearchTab = keyof typeof searchTabs

/** The tab in the address, or «Всичко». */
export function searchTabFromParam(value: string | undefined): SearchTab {
  const entry = Object.entries(searchTabs).find(([, param]) => param === value)
  return (entry?.[0] as SearchTab | undefined) ?? 'all'
}
