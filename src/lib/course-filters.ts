import {
  type CourseStatus,
  type CourseState,
  type SiteCourse,
  compareCourses,
  currentGroups,
  withStates,
} from './course-state'
import {
  type CourseAudience,
  type CourseCategoryValue,
  type ListingCategory,
  type CourseFormat,
  listingCategory,
} from './courses'
import type { Language } from './routes'

// The filters behind the lists of courses that aren't the two listings (a programme page's
// «Курсове по …», the wizard's course options): audience, category, language, format, voucher,
// state and month, narrowing the whole list in code, since the states come from the groups, which
// a database query can't order by. The two listings' own tabs and chips are src/lib/listings.ts;
// until Trello #39 these filters were also the old «Всички курсове» listing's, in its address.

export const coursesPageSize = 9

export type CourseSort = 'soonest' | 'price'

export type CourseFilters = {
  audience: CourseAudience[]
  category: ListingCategory[]
  /**
   * The stored category, whatever else lists the course: «Компютърно обучение» shows its voucher
   * courses too, which the listing keeps under «Обучение с ваучери» (Trello #51).
   */
  branch?: CourseCategoryValue[]
  language: Language[]
  format: CourseFormat[]
  voucher: boolean
  /** Upcoming, running or without a date; every course when unset. */
  status?: CourseStatus
  /**
   * Only courses with an upcoming or running group (the user, 07.12.2026: a course that isn't
   * happening isn't listed; its page stays).
   */
  scheduled?: boolean
  /** A month, YYYY-MM. */
  start?: string
  sort: CourseSort
  /** How many courses are shown: a multiple of the page size. */
  shown: number
}

export const emptyCourseFilters: CourseFilters = {
  audience: [],
  category: [],
  language: [],
  format: [],
  voucher: false,
  sort: 'soonest',
  shown: coursesPageSize,
}

const monthIn = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Sofia',
  year: 'numeric',
  month: '2-digit',
})

/** The month (YYYY-MM, in Bulgaria) of a date. */
export function monthOf(date: string): string {
  return monthIn.format(new Date(date))
}

type Stated<C> = { course: C; state: CourseState }

const priceOf = ({ state }: Stated<unknown>) =>
  state.pricing === 'free' ? 0 : (state.price?.price ?? Number.POSITIVE_INFINITY)

/**
 * The listing: every course with its state, narrowed by every filter that's on, in the list
 * order (upcoming, running, without a date) or the lowest price first. Within a group of options
 * they add up (OR); groups narrow each other (AND). A course matches a format through its own
 * format or one of its groups', and a month through an upcoming group starting in it.
 */
export function filterCourses<C extends SiteCourse>(
  courses: C[],
  filters: CourseFilters,
  today: string,
): Stated<C>[] {
  const listed = withStates(courses, today).filter(({ course, state }) => {
    if (filters.status && state.status !== filters.status) return false
    if (filters.scheduled && state.status === 'none') return false
    if (filters.audience.length && !filters.audience.some((value) => value === course.audience))
      return false
    if (filters.category.length && !filters.category.includes(listingCategory(course))) return false
    if (filters.branch?.length && !filters.branch.includes(course.category)) return false
    if (filters.language.length && !filters.language.some((value) => value === course.language))
      return false
    const groups = currentGroups(course, today)
    if (filters.format.length) {
      const formats = [course.format, ...groups.map(({ group }) => group.format)]
      if (!formats.some((format) => format && filters.format.includes(format))) return false
    }
    if (filters.voucher && !course.voucherEligible) return false
    if (filters.start) {
      const starts = groups.filter((item) => item.status === 'upcoming')
      if (!starts.some(({ group }) => monthOf(group.start) === filters.start)) return false
    }
    return true
  })
  return filters.sort === 'price'
    ? listed.sort((a, b) => priceOf(a) - priceOf(b) || compareCourses(a, b))
    : listed
}
