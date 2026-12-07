import { describe, expect, it } from 'vitest'
import { devLanguageCourses, devProfessionCourses, devProfessions } from '@/lib/dev-listing'
import {
  languageListing,
  languageQuery,
  legacyCategoryTarget,
  listingPageSize,
  parseLanguageFilters,
  parseProfessionFilters,
  professionListing,
  professionQuery,
} from '@/lib/listings'
import { routes } from '@/lib/routes'

// The two course listings (Trello #39), on the dev pages' fake courses (year 2099).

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

describe('«Професии»', () => {
  const list = (params: Record<string, string>) =>
    professionListing(devProfessionCourses, devProfessions, parseProfessionFilters(params), today)

  it('reads and writes its tab and direction', () => {
    expect(parseProfessionFilters({ vid: 'bezplatni', napravlenie: '991' })).toMatchObject({
      tab: 'free',
      chip: '991',
    })
    expect(parseProfessionFilters({ vid: 'nyama', napravlenie: 'x' })).toMatchObject({
      tab: 'all',
      chip: undefined,
    })
    expect(professionQuery({ tab: 'whole', chip: '992' })).toBe(
      '?vid=tsyala-profesia&napravlenie=992',
    )
    expect(routes.professions({ tab: 'part' })).toBe(
      '/professional-education/professions-and-specialty?vid=chast-ot-profesia',
    )
  })

  it('lists the professions’ courses with the tabs and directions that show something', () => {
    const all = list({})
    expect(titles(all.docs)).toEqual([
      'Тестов курс по цялата професия Б',
      'Тестов курс по част от професия А',
    ])
    expect(all.tabs).toEqual(['all', 'free', 'whole', 'part'])
    expect(all.chips).toEqual(['991', '992'])
  })

  it('narrows by the tab and the direction', () => {
    const free = list({ vid: 'bezplatni' })
    expect(titles(free.docs)).toEqual(['Тестов курс по част от професия А'])
    expect(free.chips).toEqual(['991'])

    const direction = list({ napravlenie: '992' })
    expect(titles(direction.docs)).toEqual(['Тестов курс по цялата професия Б'])
    expect(direction.tabs).toEqual(['all', 'whole'])
  })

  it('leaves out a course whose profession isn’t listed, and the language courses', () => {
    expect(
      professionListing(
        devProfessionCourses,
        [devProfessions[0]],
        parseProfessionFilters({}),
        today,
      ).total,
    ).toBe(1)
    expect(
      professionListing(devLanguageCourses, devProfessions, parseProfessionFilters({}), today)
        .total,
    ).toBe(0)
  })
})
