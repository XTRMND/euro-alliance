import { describe, expect, it } from 'vitest'
import { historyYears, seatRange, standardsTiles } from '@/lib/about'
import type { About, Media } from '@/payload-types'

// About's History as year tabs and «Стандарти» as a bento grid (Trello #40).

type Items = NonNullable<About['history']>['items']
type Standards = NonNullable<About['standards']>

const scan = { id: 1, url: '/api/media/file/test-scan.jpg', alt: 'Test scan' } as Media

describe('historyYears', () => {
  it('groups the events by year, in the order the years first appear', () => {
    const items: Items = [
      { year: '1999', title: 'Test event A', text: 'Text A' },
      { year: '2003', title: 'Test event B' },
      { year: '2003', title: 'Test event C', image: scan },
      { year: ' 1999 ', title: 'Test event D' },
    ]
    const years = historyYears(items)

    expect(years.map((year) => year.year)).toEqual(['1999', '2003'])
    expect(years[0].events).toEqual([
      { title: 'Test event A', text: 'Text A' },
      { title: 'Test event D', text: undefined },
    ])
    expect(years[1].caption).toBe('Test event B · Test event C')
  })

  it('takes the first picture of the year that has a file, and none otherwise', () => {
    const years = historyYears([
      { year: '2003', title: 'Test event A', image: 7 },
      { year: '2003', title: 'Test event B', image: scan },
      { year: '2017', title: 'Test event C' },
    ])
    expect(years[0].image).toBe(scan)
    expect(years[1].image).toBeNull()
  })

  it('skips an event without a year and copes with no events', () => {
    expect(historyYears([{ year: ' ', title: 'Test event A' }])).toEqual([])
    expect(historyYears(undefined)).toEqual([])
  })
})

describe('seatRange', () => {
  it('reads the seats taken and at the table from the figure', () => {
    expect(seatRange('6–12')).toEqual({ min: 6, max: 12 })
    expect(seatRange('от 8 - 10')).toEqual({ min: 8, max: 10 })
  })

  it('draws no table for a figure it can’t draw', () => {
    expect(seatRange('12')).toBeNull()
    expect(seatRange('12–6')).toBeNull()
    expect(seatRange('6–40')).toBeNull()
    expect(seatRange(null)).toBeNull()
  })
})

describe('standardsTiles', () => {
  it('shows a tile with a title or a figure, in the grid’s order', () => {
    const standards = {
      heading: 'Test heading',
      payment: { title: 'Test title' },
      groups: { figure: '1–2' },
      languages: { caption: 'Only a caption' },
    } as Standards
    expect(standardsTiles(standards)).toEqual(['groups', 'payment'])
  })
})
