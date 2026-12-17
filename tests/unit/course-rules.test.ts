import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { type CourseFields, courseRules, courseTidy, isShouting, tidy } from '@/lib/course-rules'
import { checkText, textKinds } from '@/lib/text-rules'

// v0.89.0 (the user, 17.12.2026): what a course card's fields refuse, after «ЗА ВСИЧКИ НИВА ОТ А1
// ДО С1 вкл.» in a level bubble and «ВЪЗРАСТНИ ВЪЗРАСТНИ, …» above a title.

const adults: CourseFields = { audience: 'adults', language: 'english' }
const check = (name: string, value: string, course: CourseFields = adults) =>
  courseRules[name]!((courseTidy[name] ?? tidy)(value), course)

describe('«Уточнение към аудиторията»', () => {
  it('refuses the audience again', () => {
    expect(check('audienceNote', 'Възрастни, студенти или ученици в горен курс')).toMatch(
      /вече започва с аудиторията/,
    )
    expect(check('audienceNote', 'ученици в 11 клас', { audience: 'students' })).toMatch(
      /вече започва с аудиторията/,
    )
    // «За чужденци» is what Bulgarian for adults says.
    expect(
      check('audienceNote', 'за чужденци', { audience: 'adults', language: 'bulgarian' }),
    ).toMatch(/вече започва с аудиторията/)
    expect(check('audienceNote', 'студенти и работещи')).toBe(true)
    expect(check('audienceNote', '2.–12. клас', { audience: 'students' })).toBe(true)
  })

  it('refuses a start with punctuation and a full stop at the end', () => {
    expect(check('audienceNote', ', студенти')).toMatch(/^Започнете с дума/)
    expect(check('audienceNote', 'студенти и работещи.')).toMatch(/^Без точка накрая/)
    expect(check('audienceNote', '11–12 кл.')).toBe(true) // an abbreviation keeps its stop
  })

  it('keeps the 60 characters of v0.43.0 (the farmers’ «Участници»)', () => {
    expect(checkText('земеделски стопани и наети в стопанствата', textKinds.fact)).toBe(true)
    expect(checkText('а'.repeat(61), textKinds.fact)).toMatch(/^До 60 знака/)
  })
})

describe('any text on the card', () => {
  it('refuses a text in capitals, keeps abbreviations', () => {
    expect(isShouting('ЛЕТЕН ИНТЕНЗИВЕН КУРС НИВО В1')).toBe(true)
    expect(isShouting('Подготовка за ДЗИ и НВО')).toBe(false)
    expect(isShouting('GDPR')).toBe(false)
    expect(check('title', 'ЛЕТЕН ИНТЕНЗИВЕН КУРС')).toMatch(/^Без главни букви/)
  })

  it('refuses a dash as punctuation, keeps ranges', () => {
    expect(check('description', 'Курс за възрастни – вечер')).toMatch(/^Тире само между/)
    expect(check('description', 'Курс — вечер')).toMatch(/^Тире само между/)
    expect(check('duration', '120 учебни часа, 2026–2027')).toBe(true)
  })

  it('tidies spaces before it checks', () => {
    expect(tidy('  Английски  език ')).toBe('Английски език')
  })

  it('takes a highlight only from the title', () => {
    const course = { ...adults, title: 'Обучение по растителна защита' }
    expect(check('highlight', 'растителна защита', course)).toBe(true)
    expect(check('highlight', 'Растителна защита', course)).toMatch(/^Фразата трябва/)
  })
})

describe('the seeded courses', () => {
  type Seeded = { data: Record<string, unknown> & CourseFields }
  const courses = JSON.parse(readFileSync('seed/courses.json', 'utf8')) as Seeded[]

  it('pass every rule, and fit every length', () => {
    const refused: string[] = []
    for (const { data } of courses)
      for (const [name, rule] of Object.entries(courseRules)) {
        const value = data[name]
        if (typeof value !== 'string' || !value) continue
        const verdict = rule((courseTidy[name] ?? tidy)(value), data)
        if (verdict !== true) refused.push(`${data.slug} ${name}: ${verdict} «${value}»`)
      }
    expect(refused).toEqual([])
  })
})
