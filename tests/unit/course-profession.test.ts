import { describe, expect, it } from 'vitest'
import {
  degreeConditions,
  documentParts,
  hoursSplit,
  isFirstDegree,
  otherCourseFacts,
  otherProfessionCourses,
  professionOf,
  projectOf,
  sharedSubjects,
} from '@/lib/course-profession'
import type { Profession } from '@/payload-types'

// A profession's course on its page (Trello #27): what the page computes, never typed.

const profession = (degrees: Profession['degrees']) =>
  ({ id: 1, name: 'Test profession', code: '000000', degrees }) as Profession

describe('the course’s profession and project', () => {
  it('are there only when the course was read with them', () => {
    const read = profession([])
    expect(professionOf({ profession: read })).toBe(read)
    expect(professionOf({ profession: 1 })).toBeNull()
    expect(professionOf({ profession: null })).toBeNull()
    expect(projectOf({ fundedProject: 5 })).toBeNull()
    expect(projectOf({ fundedProject: { id: 5 } as never })).toEqual({ id: 5 })
  })
})

describe('theory and practice', () => {
  it('need both numbers', () => {
    expect(hoursSplit({ theory: 60, practice: 40 })).toEqual({ theory: 60, practice: 40 })
    expect(hoursSplit({ theory: 60 })).toBeNull()
    expect(hoursSplit({ theory: 0, practice: 0 })).toBeNull()
    expect(hoursSplit(undefined)).toBeNull()
  })
})

describe('the document', () => {
  it('is the course’s wording with its degree and form', () => {
    expect(
      documentParts({ document: 'Test document', scope: 'part', degree: 'II', formNumber: '0-00' }),
    ).toEqual({ document: 'Test document', degree: 'II', form: '0-00' })
  })

  it('leaves the form out when the wording already names it', () => {
    expect(
      documentParts({
        document: 'Test 0-00 document',
        scope: 'part',
        degree: 'II',
        formNumber: '0-00',
      }),
    ).toEqual({ document: 'Test 0-00 document', degree: 'II', form: null })
  })

  it('falls back to the scope’s document, and to nothing without either', () => {
    expect(documentParts({ scope: 'whole', degree: 'III' })?.document).toBe(
      'Свидетелство за професионална квалификация',
    )
    expect(documentParts({})).toBeNull()
  })
})

describe('the degree’s conditions', () => {
  const read = profession([
    {
      degree: 'II',
      entryRequirements: [{ text: 'Test condition A' }, { text: 'Test condition B' }],
    },
    { degree: 'III' },
  ] as Profession['degrees'])

  it('are the course’s degree’s', () => {
    expect(degreeConditions(read, 'II')).toHaveLength(2)
    expect(degreeConditions(read, 'III')).toEqual([])
    expect(degreeConditions(null, 'II')).toEqual([])
  })

  it('the first degree is the profession page’s own tab', () => {
    expect(isFirstDegree(read, 'II')).toBe(true)
    expect(isFirstDegree(read, 'III')).toBe(false)
  })
})

describe('the profession’s other courses', () => {
  const course = (id: number, professionId: number | null, subjects: string[] = []) => ({
    id,
    title: `Test course ${id}`,
    profession: professionId,
    subjects: subjects.map((name) => ({ name })),
    hours: { total: id * 10 },
    scope: 'part' as const,
  })

  it('are the same profession’s, without the course itself', () => {
    const courses = [course(1, 7), course(2, 7), course(3, 8), course(4, null)]
    expect(otherProfessionCourses(courses, courses[0]).map((other) => other.id)).toEqual([2])
    expect(otherProfessionCourses(courses, courses[3])).toEqual([])
  })

  it('share their subjects only when every one has the same list', () => {
    const subjects = ['Test subject A', 'Test subject B']
    expect(sharedSubjects(course(1, 7, subjects), [course(2, 7, subjects)])).toBe(2)
    expect(sharedSubjects(course(1, 7, subjects), [course(2, 7, ['Test subject A'])])).toBeNull()
    expect(sharedSubjects(course(1, 7, subjects), [])).toBeNull()
    expect(sharedSubjects(course(1, 7), [course(2, 7)])).toBeNull()
  })

  it('are named with their hours and the document’s first word', () => {
    expect(otherCourseFacts(course(5, 7))).toEqual({
      title: 'Test course 5',
      hours: 50,
      document: 'удостоверение',
    })
  })
})
