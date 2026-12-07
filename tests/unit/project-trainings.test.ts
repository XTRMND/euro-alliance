import { describe, expect, it } from 'vitest'
import { partOfHours } from '@/lib/course-profession'
import { projectTrainings, withTrainingsFact } from '@/lib/project-trainings'
import type { Profession } from '@/payload-types'

// A funded project's «Обучения» line and «X от Y ч.» (Trello #27): computed, never typed.

const professions = [
  { id: 7, name: 'Test profession A' },
  { id: 8, name: 'Test profession B' },
]
const course = (
  fundedProject: number | null,
  profession: number | null,
  scope: 'part' | 'whole',
  total?: number,
) => ({ fundedProject, profession, scope, hours: { total } })

describe('a project’s trainings', () => {
  it('are its courses by profession, with their scope and hours', () => {
    const courses = [
      course(1, 7, 'part', 150),
      course(1, 7, 'part', 50),
      course(2, 7, 'part', 30),
      course(1, null, 'part', 10),
    ]
    expect(projectTrainings({ id: 1 }, courses, professions)).toEqual([
      { profession: 'Test profession A', scope: 'part', count: 2, hours: [150, 50] },
    ])
  })

  it('say «mixed» for both kinds, repeat no hours, and drop the hours while one is missing', () => {
    expect(
      projectTrainings(
        { id: 1 },
        [course(1, 7, 'part', 50), course(1, 7, 'whole', 50), course(1, 8, 'whole')],
        professions,
      ),
    ).toEqual([
      { profession: 'Test profession A', scope: 'mixed', count: 2, hours: [50] },
      { profession: 'Test profession B', scope: 'whole', count: 1, hours: null },
    ])
  })

  it('are none for a project without courses, or with an unknown profession', () => {
    expect(projectTrainings({ id: 3 }, [course(1, 7, 'part', 50)], professions)).toEqual([])
    expect(projectTrainings({ id: 1 }, [course(1, 99, 'part', 50)], professions)).toEqual([])
  })
})

describe('the «Обучения» fact', () => {
  const facts = [
    { label: 'Test A', value: 'a' },
    { label: 'Test B', value: 'b' },
    { label: 'Test C', value: 'c' },
  ]

  it('takes the place of a typed one of the same label', () => {
    const typed = [facts[0], { label: 'обучения ', value: 'typed' }, facts[1]]
    expect(withTrainingsFact(typed, 'Обучения', 'computed')).toEqual([
      facts[0],
      { label: 'Обучения', value: 'computed' },
      facts[1],
    ])
  })

  it('is third without one, last on a shorter list, and absent without a line', () => {
    expect(withTrainingsFact(facts, 'Обучения', 'computed')[2]).toEqual({
      label: 'Обучения',
      value: 'computed',
    })
    expect(withTrainingsFact([facts[0]], 'Обучения', 'computed')).toHaveLength(2)
    expect(withTrainingsFact(facts, 'Обучения', null)).toBe(facts)
  })
})

describe('«X от Y ч.»', () => {
  const profession = { degrees: [{ degree: 'II', fullHours: 100 }] } as Pick<Profession, 'degrees'>

  it('is the degree’s full hours for a shorter part of the profession', () => {
    expect(partOfHours({ scope: 'part', degree: 'II', hours: { total: 50 } }, profession)).toBe(100)
  })

  it('is nothing for the whole profession, a part as long, or a degree without full hours', () => {
    expect(
      partOfHours({ scope: 'whole', degree: 'II', hours: { total: 100 } }, profession),
    ).toBeNull()
    expect(
      partOfHours({ scope: 'part', degree: 'II', hours: { total: 100 } }, profession),
    ).toBeNull()
    expect(
      partOfHours({ scope: 'part', degree: 'III', hours: { total: 50 } }, profession),
    ).toBeNull()
    expect(partOfHours({ scope: 'part', degree: 'II', hours: {} }, null)).toBeNull()
  })
})
