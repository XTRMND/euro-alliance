import { describe, expect, it } from 'vitest'
import {
  audienceFromSegment,
  durationHours,
  groupByDirection,
  groupInOrder,
  hasLanguagePage,
  hiddenAnchors,
  languageFromSegment,
  otherAudience,
  programCourseFilters,
  programCtaHref,
  programInquiryHrefs,
  programListing,
  withComputedBubble,
  withCount,
} from '@/lib/programs'
import { filterCourses } from '@/lib/course-filters'
import type { SiteCourse } from '@/lib/course-state'
import { routes, topicValues } from '@/lib/routes'

describe('language program URLs', () => {
  it('read the language and the audience from their segments', () => {
    expect(languageFromSegment('english-language')).toBe('english')
    expect(languageFromSegment('bulgarian-language')).toBe('bulgarian')
    expect(languageFromSegment('angliyski')).toBeUndefined()
    expect(audienceFromSegment('language-education-for-adults')).toBe('adults')
    expect(audienceFromSegment('language-education-for-students')).toBe('students')
    expect(audienceFromSegment('language-educations-for-adults')).toBeUndefined()
  })

  it('have no Russian page for adults', () => {
    expect(hasLanguagePage('russian', 'adults')).toBe(false)
    expect(otherAudience('russian', 'students')).toBeUndefined()
    expect(otherAudience('english', 'adults')).toBe('students')
  })
})

describe('upcoming courses of a program page', () => {
  it('lists a language page its language and audience', () => {
    const filters = programCourseFilters({
      type: 'language',
      language: 'german',
      audience: 'students',
    })
    expect(filters.language).toEqual(['german'])
    expect(filters.audience).toEqual(['students'])
    expect(filters.category).toEqual([])
  })

  it('lists the vouchers page the courses payable with a voucher', () => {
    const filters = programCourseFilters({ type: 'vouchers' })
    expect(filters.voucher).toBe(true)
    expect(filters.category).toEqual([])
  })

  it('lists every other page its category', () => {
    expect(programCourseFilters({ type: 'farmers' }).category).toEqual(['farmers'])
    expect(programCourseFilters({ type: 'vocational' }).category).toEqual(['vocational'])
  })
})

describe('the courses of «Компютърно обучение» (Trello #51)', () => {
  const course = (title: string, data: Partial<SiteCourse>) =>
    ({ title, category: 'computer', groups: [], prices: [], ...data }) as SiteCourse
  const courses = [
    course('Test course A', { voucherEligible: true }),
    course('Test course B', {}),
    course('Test course C', { category: 'languages', voucherEligible: true }),
  ]
  const titles = (filters: ReturnType<typeof programCourseFilters>) =>
    filterCourses(courses, filters, '2026-12-09T00:00:00.000Z').map(({ course }) => course.title)

  it('are every course of its branch: a voucher course too, and one without a group', () => {
    const filters = programCourseFilters({ type: 'computer' })
    expect(filters.category).toEqual([])
    expect(filters.branch).toEqual(['computer'])
    expect(filters.scheduled).toBe(false)
    expect(titles(filters)).toEqual(['Test course A', 'Test course B'])
  })

  it('stay under «Обучение с ваучери» in the listing, and on the vouchers page', () => {
    expect(
      titles({ ...programCourseFilters({ type: 'computer' }), category: ['computer'] }),
    ).toEqual(['Test course B'])
    expect(titles({ ...programCourseFilters({ type: 'vouchers' }), scheduled: false })).toEqual([
      'Test course A',
      'Test course C',
    ])
  })

  it('leaves the other programmes’ pages to the courses that are happening', () => {
    expect(programCourseFilters({ type: 'vouchers' }).scheduled).toBe(true)
    expect(programCourseFilters({ type: 'teachers' }).scheduled).toBe(true)
    expect(programCourseFilters({ type: 'farmers' }).scheduled).toBe(false)
  })
})

describe('the hours in a course card’s bubble', () => {
  it('are the number its «Хорариум» starts with', () => {
    expect(durationHours('55 учебни часа')).toBe(55)
    expect(durationHours('45 уч. часа')).toBe(45)
    expect(durationHours(' 300 уч.часа ')).toBe(300)
    expect(durationHours('1 час')).toBe(1)
  })

  it('are none when it says anything else', () => {
    expect(durationHours('3 месеца')).toBeNull()
    expect(durationHours('Събота по 3 учебни часа')).toBeNull()
    expect(durationHours('')).toBeNull()
    expect(durationHours(null)).toBeNull()
  })
})

describe('a hero bubble that counts the sticker shelf', () => {
  const hero = { countBubble: { value: '8', label: 'програми' } }

  it('takes its number from the shelf and keeps its label', () => {
    const program = withComputedBubble({
      hero,
      sections: [{ blockType: 'richText' }, { blockType: 'stickers', items: [{}, {}, {}] }],
    })
    expect(program.hero.countBubble).toEqual({ value: '3', label: 'програми' })
  })

  it('counts a list the page shows when it has no shelf (the 29 programmes for teachers)', () => {
    const program = withComputedBubble(
      { hero: { countBubble: { value: '29', label: 'програми' } }, sections: [] },
      30,
    )
    expect(program.hero.countBubble).toEqual({ value: '30', label: 'програми' })
    const none = { hero: {}, sections: [] }
    expect(withComputedBubble(none, 30)).toBe(none)
  })

  it('leaves a programme without a shelf, an empty shelf, or no bubble as it is', () => {
    const plain = { hero, sections: [{ blockType: 'steps', items: [{}, {}] }] }
    expect(withComputedBubble(plain)).toBe(plain)
    const empty = { hero, sections: [{ blockType: 'stickers', items: [] }] }
    expect(withComputedBubble(empty)).toBe(empty)
    const none = { hero: {}, sections: [{ blockType: 'stickers', items: [{}] }] }
    expect(withComputedBubble(none)).toBe(none)
  })
})

describe('«{брой}» in a programme’s texts', () => {
  const rich = (text: string) => ({
    root: {
      type: 'root',
      children: [{ type: 'heading', tag: 'h2', children: [{ type: 'text', text }] }],
    },
  })
  const teachers = {
    hero: {
      countBubble: { value: '29', label: 'програми' },
      ctas: [{ label: 'Всички {брой} програми', anchor: 'programi' }],
    },
    sections: [{ blockType: 'richText', body: rich('{брой} одобрени програми') }],
    meta: { description: '{брой} програми за учители' },
  }

  it('is the number of programmes the page lists, wherever it is written', () => {
    const shown = withCount(teachers, 28)
    expect(shown.hero.ctas[0].label).toBe('Всички 28 програми')
    expect(shown.sections[0].body.root.children[0].children[0].text).toBe('28 одобрени програми')
    expect(shown.meta.description).toBe('28 програми за учители')
    expect(teachers.hero.ctas[0].label).toBe('Всички {брой} програми')
  })

  it('is the bubble’s own number on a page that counts nothing', () => {
    expect(withCount(teachers).hero.ctas[0].label).toBe('Всички 29 програми')
  })

  it('stays when there is no number at all, for the editor to see', () => {
    const bare = {
      hero: { countBubble: null, ctas: [{ label: 'Всички {брой} програми' }] },
      sections: [],
    }
    expect(withCount(bare)).toBe(bare)
  })
})

describe('hero buttons of a program page', () => {
  const listing = '/courses?ezik=angliyski'

  it('go to a section of the page by its anchor', () => {
    expect(programCtaHref({ anchor: 'kak-da-kandidatstvate' }, { shown: false, listing })).toBe(
      '#kak-da-kandidatstvate',
    )
  })

  it('go to the upcoming courses when they show, else to the listing', () => {
    const cta = { destination: 'languageCourses' }
    expect(programCtaHref(cta, { shown: true, listing })).toBe('#predstoyashti-kursove')
    expect(programCtaHref(cta, { shown: false, listing })).toBe(listing)
  })

  it('go to a fixed destination, and nowhere for an unknown one', () => {
    expect(programCtaHref({ destination: 'levelTest' }, { shown: false, listing })).toBe(
      '/contact-us?tema=test-za-nivo',
    )
    expect(programCtaHref({ destination: 'nowhere' }, { shown: false, listing })).toBeUndefined()
  })

  it('go to the free test’s ticket from «Входен тест (запитване)» on a page that has it', () => {
    expect(programCtaHref({ destination: 'levelTest' }, { shown: false, listing }, [], true)).toBe(
      '#vhoden-test',
    )
    expect(programCtaHref({ destination: 'courses' }, { shown: false, listing }, [], true)).toBe(
      '/courses',
    )
  })

  it('go nowhere when their section is kept in the CMS but not shown on the page', () => {
    const program = {
      sections: [
        { blockType: 'steps', anchor: 'kak-da-kandidatstvate' },
        { blockType: 'stickers', anchor: 'programi' },
        { blockType: 'stickers' },
      ],
    }
    const hidden = hiddenAnchors(program)
    expect(hidden).toEqual(['programi'])
    expect(
      programCtaHref({ anchor: 'programi' }, { shown: false, listing }, hidden),
    ).toBeUndefined()
    expect(
      programCtaHref({ anchor: 'kak-da-kandidatstvate' }, { shown: false, listing }, hidden),
    ).toBe('#kak-da-kandidatstvate')
  })
})

describe('groupByDirection', () => {
  it('groups professions into directions in the order of their first profession', () => {
    const row = (directionCode: string, code: string) => ({
      directionCode,
      directionName: `Direction ${directionCode}`,
      code,
    })
    const groups = groupByDirection([
      row('041', '041101'),
      row('041', '041102'),
      row('103', '103201'),
      row('101', '101103'),
      row('041', '041603'),
    ])
    expect(groups.map((group) => group.code)).toEqual(['041', '103', '101'])
    expect(groups[0].professions.map((p) => p.code)).toEqual(['041101', '041102', '041603'])
    expect(groups[1].name).toBe('Direction 103')
  })
})

describe('groupInOrder', () => {
  it('keeps the groups in the order of their first item', () => {
    const items = ['b1', 'a1', 'b2', 'c1', 'a2']
    expect(groupInOrder(items, (item) => item[0])).toEqual([['b1', 'b2'], ['a1', 'a2'], ['c1']])
  })
})

describe('«Всички … курсове» under a programme’s courses', () => {
  it('goes to «Езикови курсове» only from «Всички езикови курсове»: a page lists its own', () => {
    expect(programListing({ type: 'language', language: 'german', audience: 'adults' })).toBeNull()
    expect(
      programListing({
        type: 'language',
        language: 'bulgarian',
        audience: 'students',
        upcoming: { linkScope: 'languages' },
      }),
    ).toBe('/courses')
  })

  it('goes to «Професии» for the farmers, and nowhere for the others', () => {
    expect(programListing({ type: 'vouchers' })).toBeNull()
    expect(programListing({ type: 'farmers' })).toBe(routes.professions())
    expect(programListing({ type: 'computer' })).toBeNull()
    expect(programListing({ type: 'teachers' })).toBeNull()
  })
})

describe('a programme’s «Запитване» without courses', () => {
  it('leads where the hero’s inquiry does, never to the level test', () => {
    const language = {
      type: 'language' as const,
      hero: { ctas: [{ destination: 'languageCourses' }, { destination: 'levelTest' }] },
    }
    expect(programInquiryHrefs(language)).toEqual({
      notify: routes.contact(topicValues.course),
      inquiry: routes.contact(topicValues.course),
    })
    const vouchers = {
      type: 'vouchers' as const,
      hero: { ctas: [{ destination: 'voucherInquiry' }] },
    }
    expect(programInquiryHrefs(vouchers).inquiry).toBe(routes.contact('vaucheri'))
  })
})
