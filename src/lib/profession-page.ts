import {
  type Degree,
  degrees,
  professionDegrees,
  scopeDocuments,
  scopeSample,
} from '@/lib/professions'
import type { Course, Document, FundedProject, Profession } from '@/payload-types'

// The profession page (Trello #27, Figma 575:5568 / 576:5146): what it computes from the CMS, never
// typed. A degree is chosen in the address (?stepen=ii); the page shows that degree's courses, the
// project they're funded by, the sample of the document they end with, and the degree's own steps,
// benefits and eligibility where it has them, else the profession's.

type DegreeRow = Profession['degrees'][number]

/** The degree in the address (?stepen=ii), or null. */
export function degreeParam(value: string | string[] | undefined): Degree | null {
  const text = (Array.isArray(value) ? value[0] : value)?.toUpperCase()
  return (degrees as readonly string[]).includes(text ?? '') ? (text as Degree) : null
}

/** The degree row the page shows: the one in the address, else the first tab in the same order as the sitemap. */
export function selectedDegree(profession: Pick<Profession, 'degrees'>, wanted: Degree | null) {
  const rows = profession.degrees ?? []
  const first = professionDegrees(rows)[0]
  return (
    rows.find((row) => row.degree === wanted) ?? rows.find((row) => row.degree === first) ?? null
  )
}

const idOf = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** The profession's courses for a degree, in the order they come in. */
export function degreeCourses<C extends Pick<Course, 'profession' | 'degree'>>(
  courses: C[],
  professionId: number,
  degree: string | undefined,
): C[] {
  return courses.filter(
    (course) => idOf(course.profession) === professionId && course.degree === degree,
  )
}

/** «част от професията» or «за цялата професия» when every course has the same scope. */
export function sharedScope(courses: Pick<Course, 'scope'>[]): 'part' | 'whole' | null {
  const scopes = new Set(courses.map((course) => course.scope))
  if (scopes.size !== 1) return null
  const [scope] = scopes
  return scope === 'part' || scope === 'whole' ? scope : null
}

/** The project the courses are funded by, when they all name the same one. */
export function fundingProject<P extends Pick<FundedProject, 'id'>>(
  courses: Pick<Course, 'fundedProject'>[],
  projects: P[],
): P | null {
  const ids = new Set(courses.map((course) => idOf(course.fundedProject)))
  if (ids.size !== 1) return null
  const [id] = ids
  return projects.find((project) => project.id === id) ?? null
}

/** The document a course ends with: its own wording, else its scope's. */
export function courseDocument(course: Pick<Course, 'document' | 'scope'>): string | null {
  return (
    course.document?.trim() ||
    (course.scope === 'part' || course.scope === 'whole' ? scopeDocuments[course.scope] : null)
  )
}

/** The document's first word («Удостоверение»), for the card's chip and the sample's caption. */
export const documentWord = (document: string) => document.split(/\s+/)[0] ?? document

/** The form number when the courses share one («3-37»). */
export function sharedFormNumber(courses: Pick<Course, 'formNumber'>[]): string | null {
  const numbers = new Set(courses.map((course) => course.formNumber?.trim()).filter(Boolean))
  return numbers.size === 1 ? ([...numbers][0] as string) : null
}

/** The sample of the document the degree's courses end with, from «Документи и лицензи». */
export function degreeSample<D extends Pick<Document, 'sampleKind'>>(
  courses: Pick<Course, 'scope'>[],
  samples: D[],
): D | null {
  const scope = sharedScope(courses)
  if (!scope) return null
  return samples.find((sample) => sample.sampleKind === scopeSample[scope]) ?? null
}

/** The degree's own steps or benefits where it has them, else the profession's. */
export function degreeOrShared<K extends 'steps' | 'benefits'>(
  profession: Pick<Profession, K>,
  row: DegreeRow | null,
  key: K,
): NonNullable<Profession[K]> {
  const own = row?.[key] as Profession[K] | undefined
  return (own?.length ? own : (profession[key] ?? [])) as NonNullable<Profession[K]>
}

/** Every course free: «безплатни по проект» with a project, else «безплатни». */
export function freeness(
  courses: Pick<Course, 'free' | 'fundedProject'>[],
): 'project' | 'free' | null {
  if (!courses.length || !courses.every((course) => course.free)) return null
  return courses.every((course) => course.fundedProject) ? 'project' : 'free'
}
