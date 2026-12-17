import { describe, expect, it } from 'vitest'
import seed from '../../seed/courses.json'
import {
  checkLevelRange,
  levelText,
  readCardTag,
  readEntryLevel,
  readLevel,
  storedLevels,
} from '@/lib/course-levels'

// v0.89.0 (the user, 17.12.2026: «this should be selectable… so should the level be»).

const seedCourses = seed as unknown as { title: string; data: Record<string, unknown> }[]

describe('the level as «от» and «до»', () => {
  it('reads as the bubble says it', () => {
    expect(levelText('A1', 'B1')).toBe('A1–B1')
    expect(levelText('B2', null)).toBe('B2')
    expect(levelText('B2', 'B2')).toBe('B2')
    expect(levelText(null, 'B1')).toBeNull()
  })

  it('takes «до» only above «от», of the same kind, and grades under «Клас»', () => {
    expect(checkLevelRange('A1', 'B1', 'level')).toBe(true)
    expect(checkLevelRange('P2', 'C1', 'level')).toBe(true)
    expect(checkLevelRange('11', '12', 'grade')).toBe(true)
    expect(checkLevelRange('3', '4', 'level')).toBe(true) // DigComp
    expect(checkLevelRange('B2', 'A1', 'level')).toMatch(/по-високо/)
    expect(checkLevelRange('12', '11', 'grade')).toMatch(/по-високо/)
    expect(checkLevelRange('3', 'B1', 'level')).toMatch(/числа/)
    expect(checkLevelRange('A1', null, 'grade')).toMatch(/^Под «Клас»/)
    expect(checkLevelRange(null, 'B1', 'level')).toMatch(/«от»/)
  })
})

describe('the old free text, read once (the staging seed; the migration has its copy)', () => {
  it('finds the levels in it', () => {
    expect(readLevel('A1–B1')).toEqual({ from: 'A1', to: 'B1' })
    expect(readLevel('B2')).toEqual({ from: 'B2' })
    expect(readLevel('11–12')).toEqual({ from: '11', to: '12' })
    expect(readLevel('P2, P3, P4, S1, S2, S3, B2 и C1')).toEqual({ from: 'P2', to: 'C1' })
    // Staging's validation course, with a Cyrillic А and С.
    expect(readLevel('ЗА ВСИЧКИ НИВА ОТ А1 ДО С1 вкл.')).toEqual({ from: 'A1', to: 'C1' })
    expect(readLevel('за всички')).toBeNull()
  })

  it('reads the entry level and the card tag', () => {
    expect(readEntryLevel('А2')).toBe('A2') // Cyrillic А
    expect(readEntryLevel('Според предварителен тест')).toBe('placementTest')
    expect(readEntryLevel('средно')).toBeNull()
    expect(readCardTag('ВАЛИДИРАНЕ')).toBe('validation')
    expect(readCardTag('Групово и индивидуално')).toBe('groupAndIndividual')
    expect(readCardTag('29 програми · 1–3 кредита')).toBe('teacherProgrammes')
    expect(readCardTag('Вечерна група')).toBeNull()
  })

  it('turns a fixture into the stored fields, only those it has', () => {
    expect(storedLevels({ level: 'A1–B1', cardTag: 'Групово и индивидуално' })).toEqual({
      level: undefined,
      levelFrom: 'A1',
      levelTo: 'B1',
      cardTag: 'groupAndIndividual',
    })
    expect(storedLevels({ title: 'Тестов курс' } as object)).toEqual({})
  })

  it('reads every level, entry level and tag of the staging seed', () => {
    for (const { title, data } of seedCourses) {
      const stored = storedLevels(data)
      if (data.level) expect(stored.levelFrom, `${title}: «${data.level}»`).toBeTruthy()
      if (data.entryLevel) expect(stored.entryLevel, `${title}: «${data.entryLevel}»`).toBeTruthy()
      if (data.cardTag) expect(stored.cardTag, `${title}: «${data.cardTag}»`).toBeTruthy()
      if (data.level && data.levelUnit)
        expect(checkLevelRange(stored.levelFrom, stored.levelTo, data.levelUnit as string)).toBe(
          true,
        )
    }
  })
})
