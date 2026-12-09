// ЦПО professions and their courses (Trello #27, docs/cms-schema.md § 3), shared by the
// collections, the admin's fields and the site. Words on the site come from messages/*.json;
// these are the stored values and the admin's labels.

export const degrees = ['I', 'II', 'III', 'IV'] as const
export type Degree = (typeof degrees)[number]

export const degreeOptions = degrees.map((value) => ({ value, label: `${value} степен` }))

/** A course takes the whole profession (a state exam, «Свидетелство») or a part of it. */
export const courseScopes = ['whole', 'part'] as const
export type CourseScope = (typeof courseScopes)[number]

/** «Документ» as the scope fills it in; the editor may change it (the farmers' 150 h is a part). */
export const scopeDocuments: Record<CourseScope, string> = {
  whole: 'Свидетелство за професионална квалификация',
  part: 'Удостоверение за професионално обучение',
}

export const scopeOptions: { value: CourseScope; label: string; description: string }[] = [
  {
    value: 'whole',
    label: 'Цяла професия',
    description: 'Завършва със свидетелство, след държавен изпит.',
  },
  { value: 'part', label: 'Част от професията', description: 'Завършва с удостоверение.' },
]

type DegreeRow = { degree?: string | null; fullHours?: number | null }

/** The profession's row for a degree, if it has one. */
export function degreeRow<T extends DegreeRow>(
  rows: T[] | null | undefined,
  degree: string | null | undefined,
): T | undefined {
  return degree ? (rows ?? []).find((row) => row.degree === degree) : undefined
}

/** The degrees a profession has, in the order I–IV. */
export function professionDegrees(rows: DegreeRow[] | null | undefined): Degree[] {
  const have = new Set((rows ?? []).map((row) => row.degree))
  return degrees.filter((degree) => have.has(degree))
}

type Subject = { hours?: number | null }

/** The subjects' hours added up, or null while any subject has none. */
export function subjectsTotal(subjects: Subject[] | null | undefined): number | null {
  if (!subjects?.length) return null
  let total = 0
  for (const subject of subjects) {
    if (typeof subject.hours !== 'number') return null
    total += subject.hours
  }
  return total
}

/** Programmes whose courses belong to a profession. */
export const professionCategories = ['vocational', 'farmers'] as const
export const hasProfession = (category?: string | null) =>
  (professionCategories as readonly string[]).includes(category ?? '')

/** The documents a sample scan can show («Документи и лицензи», type «Образец»). */
export const sampleKinds = ['qualification', 'training', 'certificate'] as const
export type SampleKind = (typeof sampleKinds)[number]
export const sampleKindOptions: { value: SampleKind; label: string }[] = [
  { value: 'qualification', label: 'Свидетелство за професионална квалификация' },
  { value: 'training', label: 'Удостоверение за професионално обучение' },
  { value: 'certificate', label: 'Сертификат' },
]

/** The sample a course's scope shows: the whole profession's «Свидетелство», a part's «Удостоверение». */
export const scopeSample: Record<CourseScope, SampleKind> = {
  whole: 'qualification',
  part: 'training',
}

/**
 * How «За професията» / «За курса» is laid out, from what it holds (Trello #49): the notebook
 * beside the brochure, or one of them alone and centred. Told to the styles as `data-layout`,
 * since the section also holds the reveal's hidden marker and can't count its own children.
 */
export function aboutLayout(notebook: boolean, brochure: boolean) {
  if (notebook && brochure) return 'pair' as const
  return notebook ? ('notebook' as const) : ('brochure' as const)
}
