import type { StickerTopic } from '@/components/visuals/Sticker'
import type { CardTag } from '@/lib/course-levels'

// Option values of the Courses collection (docs/cms-schema.md § 3), shared by the collection and
// the site. Values are stored; labels on the site come from messages/*.json (courses.*), labels in
// the admin from the collection. The groups follow the Courses filters (116:1190).

export const courseAudiences = ['students', 'adults', 'companies'] as const
export type CourseAudience = (typeof courseAudiences)[number]

export const courseFormats = ['in-person', 'online'] as const
export type CourseFormat = (typeof courseFormats)[number]

/**
 * A course's category as stored: the programme branch it sits under in the admin
 * (docs/admin-redesign.md, decision 4).
 */
export const courseCategoryValues = [
  'languages',
  'vocational',
  'teachers',
  'farmers',
  'computer',
] as const
export type CourseCategoryValue = (typeof courseCategoryValues)[number]

/**
 * The «Категория» options of the public course listing (116:1190), unchanged: besides the
 * branches, «Изпити и сертификати» (exam preparation) and «Обучение с ваучери».
 */
export const listingCategories = [
  'languages',
  'exams',
  'vocational',
  'vouchers',
  'teachers',
  'farmers',
  'computer',
] as const
export type ListingCategory = (typeof listingCategories)[number]

/**
 * Where a course is listed on the site: a voucher course under «Обучение с ваучери», exam
 * preparation under «Изпити и сертификати», every other course under its branch. (Until v0.5.0
 * these were stored categories; the two became checkboxes, and the site lists as before.)
 */
export function listingCategory(course: {
  category: CourseCategoryValue
  voucherEligible?: boolean | null
  examPrep?: boolean | null
}): ListingCategory {
  if (course.voucherEligible) return 'vouchers'
  if (course.examPrep) return 'exams'
  return course.category
}

/**
 * A listing category as stored (the migration's rule, and the staging seed's for its fixtures,
 * which keep the approved list's categories): exams → languages with «Подготовка за изпит»;
 * vouchers → languages for a language course, else computer («Дигитални умения»), with «С ваучер».
 */
export function storedCategory(course: { category: ListingCategory; language?: string | null }): {
  category: CourseCategoryValue
  examPrep?: true
  voucherEligible?: true
} {
  if (course.category === 'exams') return { category: 'languages', examPrep: true }
  if (course.category === 'vouchers')
    return { category: course.language ? 'languages' : 'computer', voucherEligible: true }
  return { category: course.category }
}

/** The stickers a course can show (Course sticker set 50:274, without the hero and contact art). */
export const courseTopics = [
  'english',
  'german',
  'french',
  'italian',
  'spanish',
  'russian',
  'bulgarian',
  'exam-prep',
  'exams',
  'student',
  'teaching',
  'professional',
  'corporate',
  'computer',
  'farming',
  'translation',
  // One per ЦПО profession and computer course (the user, 02.11.2026).
  'accounting',
  'customs',
  'banking',
  'management',
  'small-business',
  'office',
  'sales',
  'marketing',
  'business-it',
  'security',
  'hotel',
  'cooking',
  'catering',
  'tour-guide',
  'travel',
  'animation',
  'plant-protection',
  'floristry',
  'real-estate',
  'hardware-and-networks',
  'word-processing',
  'spreadsheets',
  'presentations',
  'internet-and-email',
  'databases',
  'web-and-graphic-design',
  'specialised-software',
  'teachers',
] as const satisfies readonly StickerTopic[]
export type CourseTopic = (typeof courseTopics)[number]

/** The tabs over «Предстоящи курсове» on the homepage (48:231). */
export const upcomingFilters = ['all', 'students', 'adults', 'voucher', 'online'] as const
export type UpcomingFilter = (typeof upcomingFilters)[number]

type FilterableCourse = {
  audience?: CourseAudience | null
  format?: CourseFormat | null
  voucherEligible?: boolean | null
  groups?: { format?: CourseFormat | null }[] | null
}

export function matchesUpcomingFilter(course: FilterableCourse, filter: UpcomingFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'students':
    case 'adults':
      return course.audience === filter
    case 'voucher':
      return Boolean(course.voucherEligible)
    case 'online':
      return (
        course.format === 'online' ||
        (course.groups ?? []).some((group) => group.format === 'online')
      )
  }
}

type TaggedCourse = FilterableCourse & {
  category?: string | null
  language?: string | null
  audienceNote?: string | null
  cardTag?: CardTag | null
}

export type CourseTagLabels = {
  audience: Record<CourseAudience, string>
  format: Record<CourseFormat, string>
  voucher: string
  /** «За чужденци»: Bulgarian for adults (the Bulgarian page's second tab). */
  foreigners?: string
  /** «Земеделски стопани»: the farmers' courses, which have no audience of the three. */
  farmers?: string
  /** The chosen second tags' words (courses.cardTag), the teachers' one with its count. */
  cardTag?: Partial<Record<CardTag, string>>
}

/**
 * The tags above a course card's title («Възрастни • Онлайн»): the audience with its note, then
 * the card tag if set, else «С ваучер» for a voucher course, else the format.
 */
export function courseTags(course: TaggedCourse, labels: CourseTagLabels): string[] {
  const audienceLabel =
    course.language === 'bulgarian' && course.audience === 'adults' && labels.foreigners
      ? labels.foreigners
      : course.audience && labels.audience[course.audience]
  // The farmers' courses name none of the three audiences: their programme's («Земеделски
  // стопани», the card in 236:3667) stands in.
  // A note that already starts with the audience («Възрастни, студенти или ученици…», staging's
  // validation course) stands alone, not after it again («Възрастни Възрастни, …»; the user,
  // 17.12.2026). New notes can't (`notTheAudience`); this keeps the stored ones readable.
  const note = course.audienceNote?.trim()
  const audience = audienceLabel
    ? note && note.toLocaleLowerCase('bg').startsWith(audienceLabel.toLocaleLowerCase('bg'))
      ? note
      : [audienceLabel, note].filter(Boolean).join(' ')
    : course.category === 'farmers'
      ? labels.farmers
      : undefined
  const second =
    (course.cardTag && labels.cardTag?.[course.cardTag]) ||
    (course.voucherEligible ? labels.voucher : course.format && labels.format[course.format])
  return [audience, second].filter((tag): tag is string => Boolean(tag))
}
