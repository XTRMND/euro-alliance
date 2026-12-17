import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { priceLabelOf, priceLabelValues } from '@/lib/price-labels'

describe('a price’s «Етикет»', () => {
  it('reads the old texts as the choice they name', () => {
    expect(priceLabelOf('базова цена')).toBe('base')
    expect(priceLabelOf(' Промоция ')).toBe('promotion')
    expect(priceLabelOf('стойност на ваучера')).toBe('voucherValue')
    expect(priceLabelOf('за целия курс')).toBe('wholeCourse')
    expect(priceLabelOf('тестов етикет')).toBeUndefined()
    expect(priceLabelOf('')).toBeUndefined()
    expect(priceLabelOf(null)).toBeUndefined()
  })

  it('names every label the scraper’s fixtures hold', () => {
    const fixtures = readFileSync('seed/courses.json', 'utf8')
    const texts = [...fixtures.matchAll(/"priceLabel": "([^"]+)"/g)].map((match) => match[1])
    expect(texts.length).toBeGreaterThan(0)
    expect(texts.filter((text) => !priceLabelOf(text))).toEqual([])
  })

  it('has its words on the site in both languages', () => {
    for (const language of ['bg', 'en']) {
      const messages = JSON.parse(readFileSync(`src/messages/${language}.json`, 'utf8'))
      for (const value of priceLabelValues)
        expect(messages.course.priceLabel[value], `${language} ${value}`).toBeTruthy()
    }
  })
})
