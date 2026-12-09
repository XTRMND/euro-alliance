import { type CourseFilters, emptyCourseFilters } from './course-filters'
import { hrefOf } from './destinations'
import {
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
 * audience, the vouchers page the courses payable with a voucher, every other page its category
 * (the translations page has none).
 */
export function programCourseFilters(program: {
  type: ProgramType
  language?: Language | null
  audience?: Audience | null
}): CourseFilters {
  // A programme's page lists only the courses that are happening: with an upcoming or a running
  // group (the user, 07.12.2026). The farmers' are a profession's courses, which take enrolments
  // before their group is announced, so they stay listed.
  const filters: CourseFilters = { ...emptyCourseFilters, scheduled: program.type !== 'farmers' }
  switch (program.type) {
    case 'language':
      return {
        ...filters,
        language: program.language ? [program.language] : [],
        audience: program.audience ? [program.audience] : [],
      }
    case 'vouchers':
      return { ...filters, voucher: true }
    case 'translations':
      // No courses: the translation agency's page has no «Предстоящи курсове».
      return filters
    default:
      return { ...filters, category: [program.type] }
  }
}

/**
 * Where «Всички … курсове» under a programme's courses goes (Trello #39): a language page's to
 * «Езици» on its audience and language (or to all of it), Vouchers' to the «С ваучер» tab, the
 * farmers' to «Професии». The other programmes have no listing of their own beyond the page.
 */
export function programListing(program: {
  type: ProgramType
  language?: Language | null
  audience?: Audience | null
  upcoming?: { linkScope?: string | null } | null
}): string | null {
  switch (program.type) {
    case 'language':
      return program.upcoming?.linkScope === 'languages'
        ? routes.courses()
        : routes.courses({
            tab: program.audience ?? undefined,
            language: program.language ?? undefined,
          })
    case 'vouchers':
      return routes.courses({ tab: 'voucher' })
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
): string | undefined {
  if (cta.anchor) return `#${cta.anchor}`
  if (cta.destination === 'languageCourses') {
    return upcoming.shown ? `#${upcomingId}` : (upcoming.listing ?? routes.courses())
  }
  return hrefOf(cta.destination)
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
 * when it has one, else the same.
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
    .map((cta) => (cta.anchor ? undefined : hrefOf(cta.destination)))
    .find((href) => href?.startsWith(contact))
  return { notify, inquiry: hero ?? notify }
}
