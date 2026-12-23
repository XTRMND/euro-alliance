import { describe, expect, it } from 'vitest'
import { examsOf } from '@/lib/exams'
import {
  courseDocument,
  degreeCourses,
  degreeOrShared,
  degreeParam,
  degreeSample,
  documentWord,
  freeness,
  fundingProject,
  selectedDegree,
  sharedFormNumber,
  sharedScope,
} from '@/lib/profession-page'
import { routes } from '@/lib/routes'

// The profession page's computed values (Trello #27): never typed, always from the CMS.

const degreesRow = (degree: 'I' | 'II' | 'III' | 'IV', extra = {}) => ({ degree, ...extra })

describe('routes.profession', () => {
  it('is the professions listing plus the slug, the degree lowercase in ?stepen=', () => {
    expect(routes.profession('test-profession')).toBe(
      '/professional-education/professions-and-specialty/test-profession',
    )
    expect(routes.profession('test-profession', 'III')).toBe(
      '/professional-education/professions-and-specialty/test-profession?stepen=iii',
    )
  })
})

describe('degree in the address', () => {
  it('reads ?stepen= in any case, and ignores anything else', () => {
    expect(degreeParam('ii')).toBe('II')
    expect(degreeParam('IV')).toBe('IV')
    expect(degreeParam(['iii', 'i'])).toBe('III')
    expect(degreeParam('v')).toBeNull()
    expect(degreeParam(undefined)).toBeNull()
  })

  it('shows the degree asked for, else the first', () => {
    const profession = { degrees: [degreesRow('II'), degreesRow('III')] }
    expect(selectedDegree(profession, 'III')?.degree).toBe('III')
    expect(selectedDegree(profession, 'I')?.degree).toBe('II')
    expect(selectedDegree(profession, null)?.degree).toBe('II')
    expect(selectedDegree({ degrees: [degreesRow('III'), degreesRow('II')] }, null)?.degree).toBe(
      'II',
    )
    expect(selectedDegree({ degrees: [] }, 'II')).toBeNull()
  })
})

describe('the degree’s courses', () => {
  const courses = [
    { id: 1, profession: 7, degree: 'II' },
    { id: 2, profession: { id: 7 }, degree: 'II' },
    { id: 3, profession: 7, degree: 'III' },
    { id: 4, profession: 8, degree: 'II' },
    { id: 5, profession: null, degree: 'II' },
  ] as unknown as Parameters<typeof degreeCourses>[0]

  it('keeps the profession’s courses of that degree, by id or populated', () => {
    expect(degreeCourses(courses, 7, 'II').map((c) => (c as { id: number }).id)).toEqual([1, 2])
    expect(degreeCourses(courses, 7, 'IV')).toEqual([])
  })
})

describe('shared values', () => {
  it('a scope only when every course has it', () => {
    expect(sharedScope([{ scope: 'part' }, { scope: 'part' }])).toBe('part')
    expect(sharedScope([{ scope: 'part' }, { scope: 'whole' }])).toBeNull()
    expect(sharedScope([])).toBeNull()
  })

  it('a form number only when the courses share one', () => {
    expect(sharedFormNumber([{ formNumber: '3-37' }, { formNumber: ' 3-37 ' }])).toBe('3-37')
    expect(sharedFormNumber([{ formNumber: '3-37' }, { formNumber: '3-54' }])).toBeNull()
    expect(sharedFormNumber([{ formNumber: null }])).toBeNull()
  })

  it('the project when every course names the same one', () => {
    const projects = [{ id: 1 }, { id: 2 }]
    expect(
      fundingProject([{ fundedProject: 2 }, { fundedProject: { id: 2 } }] as never, projects),
    ).toEqual({ id: 2 })
    expect(fundingProject([{ fundedProject: 1 }, { fundedProject: 2 }], projects)).toBeNull()
    expect(fundingProject([{ fundedProject: 1 }, { fundedProject: null }], projects)).toBeNull()
    expect(fundingProject([{ fundedProject: 9 }], projects)).toBeNull()
  })

  it('free by project, free, or not', () => {
    expect(freeness([{ free: true, fundedProject: 1 }])).toBe('project')
    expect(freeness([{ free: true, fundedProject: null }])).toBe('free')
    expect(
      freeness([
        { free: true, fundedProject: 1 },
        { free: false, fundedProject: 1 },
      ]),
    ).toBeNull()
    expect(freeness([])).toBeNull()
  })
})

describe('the document', () => {
  it('the course’s own wording, else its scope’s', () => {
    expect(courseDocument({ document: 'Удостоверение по образец', scope: 'part' })).toBe(
      'Удостоверение по образец',
    )
    expect(courseDocument({ document: ' ', scope: 'whole' })).toBe(
      'Свидетелство за професионална квалификация',
    )
    expect(courseDocument({ document: null, scope: null })).toBeNull()
    expect(documentWord('Удостоверение за професионално обучение')).toBe('Удостоверение')
  })

  it('the sample of the scope’s document, when the courses share a scope', () => {
    const samples = [
      { id: 1, sampleKind: 'qualification' as const },
      { id: 2, sampleKind: 'training' as const },
    ]
    expect(degreeSample([{ scope: 'part' }], samples)?.id).toBe(2)
    expect(degreeSample([{ scope: 'whole' }], samples)?.id).toBe(1)
    expect(degreeSample([{ scope: 'part' }, { scope: 'whole' }], samples)).toBeNull()
  })
})

describe('steps and benefits', () => {
  const profession = {
    steps: [{ text: 'Shared step' }],
    benefits: [{ title: 'Shared benefit' }],
  }

  it('the degree’s own where it has them, else the profession’s', () => {
    const own = degreesRow('II', { steps: [{ text: 'Own step' }], benefits: [] })
    expect(degreeOrShared(profession as never, own as never, 'steps')).toEqual([
      { text: 'Own step' },
    ])
    expect(degreeOrShared(profession as never, own as never, 'benefits')).toEqual([
      { title: 'Shared benefit' },
    ])
    expect(degreeOrShared({ steps: null } as never, null, 'steps')).toEqual([])
  })
})

describe('the profession’s exams', () => {
  it('only the exams that name the profession', () => {
    const exams = [
      { id: 1, profession: 7 },
      { id: 2, profession: { id: 7 } },
      { id: 3, profession: 8 },
      { id: 4, profession: null },
    ]
    expect(examsOf(exams as never, 7).map((exam) => (exam as { id: number }).id)).toEqual([1, 2])
  })
})
