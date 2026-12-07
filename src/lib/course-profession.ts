import { courseDocument, documentWord } from '@/lib/profession-page'
import { degreeRow, hasProfession, professionDegrees } from '@/lib/professions'
import type { Course, FundedProject, Profession } from '@/payload-types'

// A profession's course on its page (Trello #27, Figma 577:5834 / 579:5406): what the page computes
// from the CMS, never typed. The hours in the hero's bubble and the ticket, the theory/practice
// split, the document with its degree and form, the conditions of the course's degree, and the
// profession's other courses for «Още по професията».

type ProfessionCourse = Pick<
  Course,
  'id' | 'title' | 'profession' | 'degree' | 'scope' | 'document' | 'formNumber' | 'hours'
>

/** The course's profession when it was read with it (depth 1), else null. */
export function professionOf(course: Pick<Course, 'profession'>): Profession | null {
  return course.profession && typeof course.profession === 'object' ? course.profession : null
}

/** The course's funding project when it was read with it (depth 1), else null. */
export function projectOf(course: Pick<Course, 'fundedProject'>): FundedProject | null {
  return course.fundedProject && typeof course.fundedProject === 'object'
    ? course.fundedProject
    : null
}

const idOf = (value: Course['profession']) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** Theory and practice when both are written: the bar's shares follow them. */
export function hoursSplit(hours: Course['hours']): { theory: number; practice: number } | null {
  const theory = hours?.theory
  const practice = hours?.practice
  if (typeof theory !== 'number' || typeof practice !== 'number') return null
  if (theory + practice <= 0) return null
  return { theory, practice }
}

/**
 * The document's parts: its wording (the course's own, else its scope's), the degree and the
 * form number, left out when the wording already names it («Удостоверение 3-37 на МОН …»).
 */
export function documentParts(
  course: Pick<Course, 'document' | 'scope' | 'formNumber' | 'degree'>,
) {
  const document = courseDocument(course)
  if (!document) return null
  const form = course.formNumber?.trim()
  return {
    document,
    degree: course.degree ?? null,
    form: form && !document.includes(form) ? form : null,
  }
}

/**
 * «X от Y ч.»: the whole profession's hours in the course's degree, for a course that is a part of
 * it and shorter; null otherwise.
 */
export function partOfHours(
  course: Pick<Course, 'scope' | 'degree' | 'hours'>,
  profession: Pick<Profession, 'degrees'> | null,
): number | null {
  const full = degreeRow(profession?.degrees, course.degree)?.fullHours
  const total = course.hours?.total
  if (course.scope !== 'part' || !full || !total || total >= full) return null
  return full
}

/**
 * A profession's course without a group still takes enrolments (577:5851, 577:6263: «Следваща
 * група: обявява се тук; запишете се, за да ви уведомим»): its button is «Запиши се», on its page
 * and on its card.
 */
export function awaitsGroup(
  course: Pick<Course, 'category' | 'profession'>,
  status: 'upcoming' | 'running' | 'none',
): boolean {
  return hasProfession(course.category) && Boolean(course.profession) && status === 'none'
}

/** The conditions of the course's degree («Кой може да участва»). */
export function degreeConditions(profession: Profession | null, degree: string | null | undefined) {
  return degreeRow(profession?.degrees, degree)?.entryRequirements ?? []
}

/** Whether the course's degree is the profession's first (its page's tab without ?stepen=). */
export function isFirstDegree(profession: Profession, degree: string | null | undefined) {
  return professionDegrees(profession.degrees)[0] === degree
}

/** The profession's other courses, in the order they come in. */
export function otherProfessionCourses<C extends ProfessionCourse>(
  courses: C[],
  course: ProfessionCourse,
) {
  const id = idOf(course.profession)
  if (id === null) return []
  return courses.filter((other) => other.id !== course.id && idOf(other.profession) === id)
}

const subjectNames = (course: Pick<Course, 'subjects'>) =>
  (course.subjects ?? []).map((subject) => subject.name.trim()).join('\n')

/**
 * Every course of the profession has the same subjects: the page says so above the table
 * («Предметите са общи за двата курса по професията.»). The number of courses, or null.
 */
export function sharedSubjects(
  course: Pick<Course, 'subjects'>,
  others: Pick<Course, 'subjects'>[],
): number | null {
  const names = subjectNames(course)
  if (!names || !others.length) return null
  return others.every((other) => subjectNames(other) === names) ? others.length + 1 : null
}

/** «Устойчиво управление…», 50 ч., удостоверение: one other course for the profession's card. */
export function otherCourseFacts(course: Pick<Course, 'title' | 'hours' | 'document' | 'scope'>) {
  const document = courseDocument(course)
  return {
    title: course.title,
    hours: course.hours?.total ?? null,
    document: document ? documentWord(document).toLocaleLowerCase('bg') : null,
  }
}
