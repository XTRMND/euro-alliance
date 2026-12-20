import { describe, expect, it } from 'vitest'
import { devLanguageCourses, devProfessionCourses } from '@/lib/dev-listing'
import {
  languageListing,
  languageQuery,
  legacyCategoryTarget,
  listingPageSize,
  parseLanguageFilters,
  twoColumns,
  professionsOverview,
} from '@/lib/listings'
import { routes } from '@/lib/routes'

// «Езици» (Trello #39) on the dev pages' fake courses (year 2099), and «Професионално обучение»
// (Trello #67) on obviously fake professions.

const today = '2099-01-01T00:00:00.000Z'
const titles = (docs: { title: string }[]) => docs.map((doc) => doc.title)

describe('«Езици» in the address', () => {
  it('reads one tab and one language from the old listing’s parameters', () => {
    expect(parseLanguageFilters({})).toEqual({
      tab: 'all',
      chip: undefined,
      sort: 'soonest',
      shown: listingPageSize,
    })
    expect(parseLanguageFilters({ auditoria: 'uchenitsi', ezik: 'nemski' })).toMatchObject({
      tab: 'students',
      chip: 'german',
    })
    // An old link with its category: the audience still picks the tab.
    expect(parseLanguageFilters({ kategoria: 'ezitsi', auditoria: 'vazrastni' }).tab).toBe('adults')
    expect(parseLanguageFilters({ finansirane: 'vaucher' }).tab).toBe('voucher')
    expect(parseLanguageFilters({ format: 'onlayn' }).tab).toBe('online')
    expect(parseLanguageFilters({ kategoria: 'izpiti-i-sertifikati' }).tab).toBe('exams')
    expect(
      parseLanguageFilters({ ezik: 'klingonski', sortirane: 'tsena', pokazani: '13' }),
    ).toEqual({
      tab: 'all',
      chip: undefined,
      sort: 'price',
      shown: 2 * listingPageSize,
    })
  })

  it('writes a view back, defaults left out', () => {
    expect(languageQuery({})).toBe('')
    expect(languageQuery({ tab: 'all' })).toBe('')
    expect(languageQuery({ tab: 'students', chip: 'english' })).toBe(
      '?auditoria=uchenitsi&ezik=angliyski',
    )
    expect(languageQuery({ tab: 'voucher', sort: 'price', shown: 24 })).toBe(
      '?finansirane=vaucher&sortirane=tsena&pokazani=24',
    )
    expect(routes.courses({ tab: 'exams' })).toBe('/courses?kategoria=izpiti-i-sertifikati')
    for (const query of ['?auditoria=vazrastni&ezik=nemski', '?format=onlayn&sortirane=tsena']) {
      const params = Object.fromEntries(new URLSearchParams(query))
      expect(languageQuery(parseLanguageFilters(params))).toBe(query)
    }
  })

  it('sends the old listing’s other categories to their programme', () => {
    expect(legacyCategoryTarget({ kategoria: 'profesionalno-obuchenie' })).toBe(
      routes.professions(),
    )
    expect(legacyCategoryTarget({ kategoria: 'obuchenie-za-zemedeltsi' })).toBe(
      routes.professions(),
    )
    expect(legacyCategoryTarget({ kategoria: 'kompyutarni-kursove' })).toBe(
      routes.computerCourses(),
    )
    expect(legacyCategoryTarget({ kategoria: 'pedagogicheski-spetsialisti' })).toBe(
      routes.teachers(),
    )
    expect(legacyCategoryTarget({ kategoria: 'obuchenie-s-vaucheri' })).toBe(routes.vouchers())
    expect(legacyCategoryTarget({ kategoria: 'ezitsi' })).toBeNull()
    expect(legacyCategoryTarget({ kategoria: 'izpiti-i-sertifikati' })).toBeNull()
    expect(legacyCategoryTarget({})).toBeNull()
  })
})

describe('«Езици»', () => {
  const list = (params: Record<string, string>) =>
    languageListing(devLanguageCourses, parseLanguageFilters(params), today)

  it('lists every language course, upcoming first, with the tabs and languages that show something', () => {
    const all = list({})
    expect(titles(all.docs)).toEqual([
      'Тестов английски за ученици',
      'Тестов английски B2',
      'Тестов немски A1',
      'Тестова подготовка за изпит',
    ])
    expect(all.total).toBe(4)
    // «Изпити» has no tab until its link is open.
    expect(all.tabs).toEqual(['all', 'students', 'adults', 'voucher', 'online'])
    expect(all.chips).toEqual(['english', 'german', 'bulgarian'])
  })

  it('narrows by the tab and the language, and offers nothing that would be empty', () => {
    const students = list({ auditoria: 'uchenitsi' })
    expect(titles(students.docs)).toEqual([
      'Тестов английски за ученици',
      'Тестова подготовка за изпит',
    ])
    expect(students.chips).toEqual(['english', 'bulgarian'])

    const german = list({ ezik: 'nemski' })
    expect(titles(german.docs)).toEqual(['Тестов немски A1'])
    expect(german.tabs).toEqual(['all', 'adults', 'voucher'])

    expect(titles(list({ format: 'onlayn' }).docs)).toEqual(['Тестов английски B2'])
    expect(titles(list({ finansirane: 'vaucher' }).docs)).toEqual(['Тестов немски A1'])
  })

  it('shows «Изпити» as a tab only while it’s open', () => {
    const exams = list({ kategoria: 'izpiti-i-sertifikati' })
    expect(titles(exams.docs)).toEqual(['Тестова подготовка за изпит'])
    expect(exams.tabs).toContain('exams')
  })

  it('keeps an open tab and language even when together they show nothing', () => {
    const empty = list({ format: 'onlayn', ezik: 'nemski' })
    expect(empty.total).toBe(0)
    expect(empty.tabs).toContain('online')
    expect(empty.chips).toContain('german')
  })

  it('sorts by the lowest price, a course without one last', () => {
    expect(titles(list({ sortirane: 'tsena' }).docs)).toEqual([
      'Тестов немски A1',
      'Тестов английски за ученици',
      'Тестов английски B2',
      'Тестова подготовка за изпит',
    ])
  })

  it('leaves out a course that isn’t happening: no upcoming or running group', () => {
    const all = list({})
    expect(titles(all.docs)).not.toContain('Тестов френски без дата')
    expect(all.chips).not.toContain('french')
    expect(list({ ezik: 'frenski' }).total).toBe(0)
  })

  it('leaves out the other programmes’ courses', () => {
    expect(languageListing(devProfessionCourses, parseLanguageFilters({}), today).total).toBe(0)
  })
})

describe('«Професионално обучение»', () => {
  const profession = (id: number, code: string, directionCode = code.slice(0, 3)) => ({
    id,
    code,
    directionCode,
    directionName: `Тестово направление ${directionCode}`,
  })
  const course = (category: string, professionId: number | null) =>
    ({ category, profession: professionId }) as Parameters<typeof professionsOverview>[1][number]

  it('gives a card to each profession with a course, by code, and lists them all by direction', () => {
    const professions = [profession(1, '992001'), profession(2, '991002'), profession(3, '991001')]
    const overview = professionsOverview(professions, [
      course('vocational', 1),
      course('farmers', 1),
      course('vocational', 2),
      course('languages', null),
      course('computer', null),
    ])
    expect(
      overview.withCourses.map(({ profession, courses }) => [profession.code, courses]),
    ).toEqual([
      ['991002', 1],
      ['992001', 2],
    ])
    expect(overview.computerCourses).toBe(1)
    // A card's profession is a row too (the client, 20.12.2026).
    const rows = overview.licensed.flat()
    expect(rows.map((direction) => direction.code)).toEqual(['991', '992'])
    expect(rows.map((direction) => direction.professions.map((item) => item.code))).toEqual([
      ['991001', '991002'],
      ['992001'],
    ])
  })

  it('leaves out a course whose profession isn’t listed (one hidden altogether)', () => {
    const overview = professionsOverview([profession(1, '991001')], [course('vocational', 9)])
    expect(overview.withCourses).toEqual([])
    expect(overview.licensed.flat()).toHaveLength(1)
  })

  it('splits the directions into two columns of about the same height, never one in two', () => {
    // The frame (236:3667): 041 (9) + 073 (1) | 081 (1) + 101 (7) + 103 (1).
    const directions = [9, 1, 1, 7, 1].map((size, index) => ({
      code: String(index),
      professions: Array.from({ length: size }, () => ({})),
    }))
    const [left, right] = twoColumns(directions)
    expect(left.map(({ code }) => code)).toEqual(['0', '1'])
    expect(right.map(({ code }) => code)).toEqual(['2', '3', '4'])
    expect(twoColumns([directions[0]])).toEqual([[directions[0]], []])
    expect(twoColumns([])).toEqual([[], []])
  })

  it('has one address, without the old tabs', () => {
    expect(routes.professions()).toBe('/professional-education/professions-and-specialty')
    expect(routes.inquireProfession('test-profesia')).toBe(
      '/contact-us?tema=kursove&profesia=test-profesia',
    )
  })
})
