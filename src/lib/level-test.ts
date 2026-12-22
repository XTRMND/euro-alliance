import { cefrLevels } from './course-levels'

// The free entry-level test for adults (Trello #81, EA 22.12.2026): the tests stay in the
// centre's Google Forms and the site only links to them. A language programme for adults holds
// the form's address, its levels and its number of questions («Тест за входно ниво»); with no
// address nothing shows. Pure: the CMS, the pages and the tests share it.

/** Where a test's form may live: Google Forms, and its short links. */
const hosts = ['docs.google.com', 'forms.gle']

/**
 * True for the address of a Google Form: https, on docs.google.com under /forms/ or on
 * forms.gle, with no user name, password or port. Never `javascript:`, `data:` or another site.
 */
export function isLevelTestUrl(value: string | null | undefined): boolean {
  if (!value || value !== value.trim()) return false
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false
  if (!hosts.includes(url.hostname)) return false
  return url.hostname !== 'docs.google.com' || url.pathname.startsWith('/forms/')
}

/** The editor's message for an address it won't take. */
export const levelTestUrlError =
  'Адрес на Google формуляр: https://docs.google.com/forms/… или https://forms.gle/…'

export type LevelTestLevel = (typeof cefrLevels)[number]

export type LevelTest = {
  formUrl: string
  levelFrom?: LevelTestLevel | null
  levelTo?: LevelTestLevel | null
  questions?: number | null
}

/** True, or why «до» doesn't go with «от». */
export function checkLevelTestRange(
  from: string | null | undefined,
  to: string | null | undefined,
): true | string {
  if (to && !from) return 'Изберете и «от».'
  if (!from || !to) return true
  return cefrLevels.indexOf(to as LevelTestLevel) >= cefrLevels.indexOf(from as LevelTestLevel)
    ? true
    : '«До» не е по-ниско от «от».'
}

type ProgramLike = {
  type?: string | null
  audience?: string | null
  levelTest?: {
    formUrl?: string | null
    levelFrom?: string | null
    levelTo?: string | null
    questions?: number | null
  } | null
}

/**
 * A programme's test, when it shows: a language programme for adults whose form address is one
 * the editor would take (a stored value is checked again before it reaches a page).
 */
export function levelTestOf(program: ProgramLike | null | undefined): LevelTest | null {
  if (program?.type !== 'language' || program.audience !== 'adults') return null
  const test = program.levelTest
  if (!test?.formUrl || !isLevelTestUrl(test.formUrl)) return null
  const level = (value?: string | null) =>
    value && (cefrLevels as readonly string[]).includes(value) ? (value as LevelTestLevel) : null
  return {
    formUrl: test.formUrl,
    levelFrom: level(test.levelFrom),
    levelTo: level(test.levelTo),
    questions: typeof test.questions === 'number' && test.questions > 0 ? test.questions : null,
  }
}

/**
 * The language whose adults' programme a course's page links the test of: an adults' language
 * course, not «Валидиране на знания» (its exam is the test). Whether that programme has a test is
 * its record's (`levelTestOf`).
 */
export function levelTestLanguage<L extends string>(course: {
  audience?: string | null
  language?: L | null
  cardTag?: string | null
}): L | null {
  return course.audience === 'adults' && course.language && course.cardTag !== 'validation'
    ? course.language
    : null
}

/**
 * The test whose ticket a programme's page shows: one with a form (`levelTestOf`) and a section
 * of systems to hold it. On such a page the wizard's «Тест за ниво» links lead to the ticket.
 */
export function levelTestTicketOf(
  program: (ProgramLike & { sections?: { blockType: string }[] | null }) | null | undefined,
): LevelTest | null {
  const test = levelTestOf(program)
  return test && program?.sections?.some((section) => section.blockType === 'textbookSystems')
    ? test
    : null
}
