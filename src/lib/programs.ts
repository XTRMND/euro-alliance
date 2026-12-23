import { type CourseFilters, emptyCourseFilters } from './course-filters'
import { hrefOf } from './destinations'
import {
  anchors,
  type Audience,
  audienceSegments,
  hasLanguagePage,
  type Language,
  languages,
  languageSegments,
  routes,
  topicValues,
} from './routes'

// The language program URLs (/language-education/{audience}/{language}) back to their keys.
// Russian is taught to students only, so …/language-education-for-adults/russian-language is no
// page.

export function languageFromSegment(segment: string): Language | undefined {
  return languages.find((language) => languageSegments[language] === segment)
}

export function audienceFromSegment(segment: string): Audience | undefined {
  return (Object.keys(audienceSegments) as Audience[]).find(
    (audience) => audienceSegments[audience] === segment,
  )
}

export { hasLanguagePage }

/** The other audience's page for the Audience tabs, if it exists. */
export function otherAudience(language: Language, audience: Audience): Audience | undefined {
  const other: Audience = audience === 'adults' ? 'students' : 'adults'
  return hasLanguagePage(language, other) ? other : undefined
}

type ProgramType =
  'language' | 'vocational' | 'vouchers' | 'teachers' | 'farmers' | 'computer' | 'translations'

/**
 * The courses a program page lists under «Предстоящи курсове»: a language page its language and
 * audience, the vouchers page the courses payable with a voucher, the computer courses' page
 * every course of its branch, every other page its category (the translations page has none).
 */
export function programCourseFilters(program: {
  type: ProgramType
  language?: Language | null
  audience?: Audience | null
}): CourseFilters {
  // A programme's page lists only the courses that are happening: with an upcoming or a running
  // group (the user, 07.12.2026). The farmers' are a profession's courses, which take enrolments
  // before their group is announced, so they stay listed.
  // The computer courses' page is laid out as a profession's (Trello #51) and lists its courses
  // the same way: every published one, with or without a group.
  const filters: CourseFilters = {
    ...emptyCourseFilters,
    scheduled: program.type !== 'farmers' && program.type !== 'computer',
  }
  switch (program.type) {
    case 'language':
      return {
        ...filters,
        language: program.language ? [program.language] : [],
        audience: program.audience ? [program.audience] : [],
      }
    case 'vouchers':
      return { ...filters, voucher: true }
    case 'computer':
      // By the stored category: its voucher courses («Цифрова компетентност») are listed under
      // «Обучение с ваучери» and belong here as well.
      return { ...filters, branch: ['computer'] }
    case 'translations':
      // No courses: the translation agency's page has no «Предстоящи курсове».
      return filters
    default:
      return { ...filters, category: [program.type] }
  }
}

/**
 * Where «Всички … курсове» under a programme's courses goes (Trello #39): a language page's to
 * «Езикови курсове» when it says «Всички езикови курсове», the farmers' to «Професии». The other
 * programmes have no listing of their own beyond the page (the vouchers' «С ваучер» tab went with
 * v0.99.0).
 */
export function programListing(program: {
  type: ProgramType
  language?: Language | null
  audience?: Audience | null
  upcoming?: { linkScope?: string | null } | null
}): string | null {
  switch (program.type) {
    case 'language':
      // «Езикови курсове» lists languages, not their courses, since v0.99.0: a language's own
      // courses are all on its page, so only «Всички езикови курсове» (`linkScope`) leads there.
      return program.upcoming?.linkScope === 'languages' ? routes.courses() : null
    case 'farmers':
    case 'vocational':
      return routes.professions()
    default:
      return null
  }
}

/** The id of a program page's «Предстоящи курсове». */
export const upcomingId = 'predstoyashti-kursove'

/**
 * Where a hero button goes: a section of the page (its anchor), a fixed destination, or for
 * «Курсове: езици» the page's own upcoming courses when they show, else the filtered listing.
 */
export function programCtaHref(
  cta: { destination?: string | null; anchor?: string | null },
  upcoming: { shown: boolean; listing: string | null },
  /** Anchors of sections the page doesn't show: a button to one has no destination. */
  hidden: string[] = [],
  /** The page has the free test's ticket: «Входен тест (запитване)» leads to it (Trello #81). */
  levelTestTicket = false,
): string | undefined {
  if (cta.anchor) return hidden.includes(cta.anchor) ? undefined : `#${cta.anchor}`
  if (cta.destination === 'levelTest' && levelTestTicket) return `#${anchors.levelTest}`
  if (cta.destination === 'languageCourses') {
    return upcoming.shown ? `#${upcomingId}` : (upcoming.listing ?? routes.courses())
  }
  return hrefOf(cta.destination)
}

/** The kinds of section a programme keeps in the CMS but its page doesn't show. */
export const hiddenSections: string[] = ['stickers']

/**
 * The anchors of a programme's sections that its page doesn't show: the sticker shelf («Програми
 * по информационни технологии») left the computer courses' page (Trello #56) and keeps its data,
 * so the hero's «Програмите» button, which led to it, isn't shown either.
 */
export function hiddenAnchors(program: {
  sections?: { blockType: string; anchor?: string | null }[] | null
}): string[] {
  return (program.sections ?? [])
    .filter((section) => hiddenSections.includes(section.blockType))
    .map((section) => section.anchor)
    .filter((anchor): anchor is string => Boolean(anchor))
}

/** Items grouped by a key, in the list's order: a group comes where its first item is. */
export function groupInOrder<T>(items: T[], keyOf: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups.values()]
}

/** The ЦПО professions in their directions' cards, in the list's order. */
export function groupByDirection<P extends { directionCode: string; directionName: string }>(
  professions: P[],
): { code: string; name: string; professions: P[] }[] {
  return groupInOrder(professions, (profession) => profession.directionCode).map((group) => ({
    code: group[0].directionCode,
    name: group[0].directionName,
    professions: group,
  }))
}

/**
 * Where a programme's «няма предстоящи курсове» sends a visitor (Trello #50): «Уведоми ме» to the
 * wizard on the programme's topic, and «Запитване» to where the hero's own inquiry button leads,
 * when it has one, else the same. A language page's «Направи входния тест» isn't its inquiry: it
 * opened «Тест за ниво» from «Запитване» until v0.101.0.
 */
export function programInquiryHrefs(program: {
  type: ProgramType
  hero?: { ctas?: { destination?: string | null; anchor?: string | null }[] | null } | null
}): { notify: string; inquiry: string } {
  const notify = routes.contact(
    program.type === 'vouchers' ? topicValues.voucher : topicValues.course,
  )
  const contact = routes.contact()
  const hero = (program.hero?.ctas ?? [])
    .map((cta) =>
      cta.anchor || cta.destination === 'levelTest' ? undefined : hrefOf(cta.destination),
    )
    .find((href) => href?.startsWith(contact))
  return { notify, inquiry: hero ?? notify }
}

/**
 * The hours a course's «Хорариум» starts with («55 учебни часа» → 55), for the bubble of its
 * System card; null when it says anything else first.
 */
export function durationHours(duration: string | null | undefined): number | null {
  const match = duration?.trim().match(/^(\d+)\s+(?:уч\.\s*|учебни\s+)?час/i)
  return match ? Number(match[1]) : null
}

type BubbleProgram = {
  hero: { countBubble?: { value?: string | null; label?: string | null } | null }
  sections?: { blockType: string; items?: unknown[] | null }[] | null
}

/**
 * A programme whose hero bubble counts its sticker shelf («8 програми» on «Компютърно обучение»,
 * Trello #51; the shelf is kept in the CMS though the page no longer shows it, Trello #56), or the
 * list of a collection its page shows (`listed`: «29 програми» on «Педагогически специалисти»,
 * Trello #52): the number is the list's, so adding a programme there
 * moves it; the label stays the editor's. A programme without either, or without a bubble, is
 * returned as it is.
 */
export function withComputedBubble<P extends BubbleProgram>(program: P, listed = 0): P {
  const count = countedBy(program, listed)
  if (!count || !program.hero.countBubble?.value) return program
  return {
    ...program,
    hero: { ...program.hero, countBubble: { ...program.hero.countBubble, value: String(count) } },
  }
}

/** What a programme's page counts: its sticker shelf, or the list it shows; 0 when neither. */
function countedBy(program: BubbleProgram, listed: number): number {
  const shelf = (program.sections ?? []).find((section) => section.blockType === 'stickers')
  return shelf?.items?.length || listed
}

/**
 * Written in a programme's texts, the number its bubble shows: «Всички {брой} програми» on
 * «Педагогически специалисти» follows the programmes on the site, as the bubble does (the user,
 * 11.12.2026: a hidden programme left «29» in the texts).
 */
export const countToken = '{брой}'

/** Every `{брой}` in a value, however deep (plain strings and rich text's text nodes), as `count`. */
export function fillCount<T>(value: T, count: string): T {
  if (typeof value === 'string') return value.replaceAll(countToken, count) as T
  if (Array.isArray(value)) return value.map((item) => fillCount(item, count)) as T
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [key, fillCount(inner, count)]),
  ) as T
}

/**
 * A programme with `{брой}` in its texts (the hero, the sections, the SEO fields) replaced by what
 * its page counts, or by its bubble's own number when the page counts nothing. Without either, the
 * token stays, for the editor to see in the preview.
 */
export function withCount<P extends BubbleProgram>(program: P, listed = 0): P {
  const count = String(countedBy(program, listed) || program.hero.countBubble?.value || '')
  return count ? fillCount(program, count) : program
}
