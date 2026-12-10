import { describe, expect, it } from 'vitest'
import courses from '../../seed/courses.json'

// The eight IT programmes of «Компютърно обучение» (Trello #62): courses in the staging seed, in
// the old site's titles and order, hidden until the office announces them.

describe('the eight IT courses in the seed', () => {
  const computer = (
    courses as { title: string; data: Record<string, unknown>; groups: unknown[] }[]
  ).filter((course) => course.data.category === 'computer')

  it('are the old site’s eight, in its order', () => {
    expect(computer.map((course) => course.title)).toEqual([
      'Компютри, периферия и мрежи',
      'Текстообработка',
      'Електронни таблици',
      'Презентации',
      'Интернет и e-mail клиенти',
      'Бази данни',
      'Web и графичен дизайн',
      'Специализиран софтуер',
    ])
  })

  it('come hidden, and without a group', () => {
    for (const course of computer) {
      expect(course.data.availability, course.title).toBe('hidden')
      expect(course.groups, course.title).toEqual([])
    }
  })

  it('leave every other course as it was: running', () => {
    const others = (courses as { data: Record<string, unknown> }[]).filter(
      (course) => course.data.category !== 'computer',
    )
    expect(others.length).toBeGreaterThan(0)
    expect(others.every((course) => course.data.availability === undefined)).toBe(true)
  })
})
