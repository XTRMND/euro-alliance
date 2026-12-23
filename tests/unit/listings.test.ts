import { describe, expect, it } from 'vitest'
import type { SiteCourse } from '@/lib/course-state'
import { devLanguageCourses, devLanguagePages, devProfessionCourses } from '@/lib/dev-listing'
import {
  languageListing,
  languageListingMove,
  languageOverview,
  languageQuery,
  legacyCategoryTarget,
  listingPageSize,
  parseLanguageFilters,
  twoColumns,
  professionsEnrolling,
  professionsOverview,
} from '@/lib/listings'
import { routes } from '@/lib/routes'

// «Езикови курсове» (Trello #39; the languages since v0.99.0) on the dev pages' fake courses (year
// 2099) and pages, and «Професионално обучение» (Trello #67) on obviously fake professions.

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
    // «С ваучер» and «Онлайн» went with v0.99.0 (languageListingMove).
    expect(parseLanguageFilters({ finansirane: 'vaucher' }).tab).toBe('all')
    expect(parseLanguageFilters({ format: 'onlayn' }).tab).toBe('all')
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
    expect(languageQuery({ tab: 'exams', sort: 'price', shown: 24 })).toBe(
      '?kategoria=izpiti-i-sertifikati&sortirane=tsena&pokazani=24',
    )
    expect(routes.courses({ tab: 'exams' })).toBe('/courses?kategoria=izpiti-i-sertifikati')
    for (const query of [
      '?auditoria=vazrastni&ezik=nemski',
      '?kategoria=izpiti-i-sertifikati&sortirane=tsena',
    ]) {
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

describe('«Езикови курсове»’s old views', () => {
  it('send «С ваучер» to its page, and a language to its page on the tab’s audience', () => {
    const move = (query: Record<string, string>) => languageListingMove(query, devLanguagePages)
    expect(move({ finansirane: 'vaucher' })).toBe(routes.vouchers())
    expect(move({ ezik: 'nemski' })).toBe(routes.languageProgram('german', 'adults'))
    expect(move({ ezik: 'angliyski', auditoria: 'uchenitsi' })).toBe(
      routes.languageProgram('english', 'students'),
    )
    // A language without a page stays on the listing, as do «Онлайн» and «Изпити» with a language.
    expect(move({ ezik: 'frenski' })).toBeNull()
    expect(move({ format: 'onlayn' })).toBeNull()
    expect(move({ kategoria: 'izpiti-i-sertifikati', ezik: 'angliyski' })).toBeNull()
    expect(move({})).toBeNull()
  })
})

describe('«Езикови курсове»: the languages', () => {
  const view = (tab: 'all' | 'students' | 'adults', pages = devLanguagePages) =>
    languageOverview(devLanguageCourses, pages, tab, today)

  it('gives a card to each language with a course happening, in the frame’s order', () => {
    expect(view('all').cards).toEqual([
      {
        language: 'english',
        page: { language: 'english', audience: 'adults', levelTest: expect.anything() },
        audiences: ['adults', 'students'],
        courses: 2,
      },
      {
        language: 'german',
        page: { language: 'german', audience: 'adults', levelTest: expect.anything() },
        audiences: ['adults'],
        courses: 1,
      },
      // Students only: the card opens their page.
      {
        language: 'bulgarian',
        page: { language: 'bulgarian', audience: 'students', levelTest: null },
        audiences: ['students'],
        courses: 1,
      },
    ])
  })

  it('narrows the cards to a tab’s audience, the card opening that audience’s page', () => {
    expect(view('students').cards.map((card) => [card.language, card.page.audience])).toEqual([
      ['english', 'students'],
      ['bulgarian', 'students'],
    ])
    expect(view('adults').cards.map((card) => [card.language, card.courses])).toEqual([
      ['english', 1],
      ['german', 1],
    ])
  })

  it('counts a course only where its language has a page for its audience', () => {
    const withoutStudents = devLanguagePages.filter(
      (page) => !(page.language === 'english' && page.audience === 'students'),
    )
    expect(view('all', withoutStudents).cards[0]).toMatchObject({
      language: 'english',
      audiences: ['adults'],
      courses: 1,
    })
    expect(view('students', withoutStudents).cards.map((card) => card.language)).toEqual([
      'bulgarian',
    ])
  })

  it('leaves out a course that isn’t happening, and the other programmes’ courses', () => {
    expect(view('all').cards.map((card) => card.language)).not.toContain('french')
    expect(languageOverview(devProfessionCourses, devLanguagePages, 'all', today).cards).toEqual([])
  })

  it('lists every language page by audience, adults first, whatever the tab', () => {
    const columns = (tab: 'all' | 'students') =>
      view(tab).columns.map((column) => [
        column.audience,
        column.pages.map((page) => page.language),
      ])
    const expected = [
      ['adults', ['english', 'german', 'bulgarian']],
      ['students', ['english', 'german', 'bulgarian']],
    ]
    expect(columns('all')).toEqual(expected)
    expect(columns('students')).toEqual(expected)
  })

  it('counts each row’s own courses with a start date, whatever the tab (its «Записване»)', () => {
    const counts = (tab: 'all' | 'students') =>
      view(tab).columns.flatMap((column) =>
        column.pages.map((page) => `${page.language} ${page.audience}: ${page.courses}`),
      )
    const expected = [
      'english adults: 1',
      'german adults: 1',
      'bulgarian adults: 0',
      'english students: 1',
      'german students: 0',
      'bulgarian students: 1',
    ]
    expect(counts('all')).toEqual(expected)
    expect(counts('students')).toEqual(expected)
  })
})

describe('«Изпити и сертификати»', () => {
  const list = (params: Record<string, string>) =>
    languageListing(
      devLanguageCourses,
      parseLanguageFilters({ kategoria: 'izpiti-i-sertifikati', ...params }),
      today,
    )

  it('lists the exam courses, with the languages they’re in as chips', () => {
    const exams = list({})
    expect(titles(exams.docs)).toEqual(['Тестова подготовка за изпит'])
    expect(exams.chips).toEqual(['bulgarian'])
  })

  it('keeps an open language even when it shows nothing', () => {
    const empty = list({ ezik: 'nemski' })
    expect(empty.total).toBe(0)
    expect(empty.chips).toContain('german')
  })

  it('sorts by the lowest price and leaves out the other programmes’ courses', () => {
    expect(list({ sortirane: 'tsena' }).total).toBe(1)
    expect(
      languageListing(
        devProfessionCourses,
        parseLanguageFilters({ kategoria: 'izpiti-i-sertifikati' }),
        today,
      ).total,
    ).toBe(0)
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

  it('opens enrolment for a profession only while a course of it has a group with a date', () => {
    const dated = (
      id: number,
      groups: { start: string; end?: string }[],
      category = 'vocational',
    ) => ({ category, profession: id, groups }) as unknown as SiteCourse
    const enrolling = professionsEnrolling(
      [
        dated(1, [{ start: '2099-02-01T00:00:00.000Z' }]),
        dated(2, [{ start: '2098-09-01T00:00:00.000Z' }], 'farmers'),
        dated(3, []),
        dated(4, [{ start: '2098-01-01T00:00:00.000Z', end: '2098-06-01T00:00:00.000Z' }]),
        dated(5, [{ start: '2099-02-01T00:00:00.000Z' }], 'languages'),
      ],
      today,
    )
    // Upcoming and running count; no group, an ended one or another programme's course don't.
    expect([...enrolling].sort()).toEqual([1, 2])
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
