import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  fromTransliterated,
  isFixedPage,
  isSitePath,
  itemPageOf,
  legacyNewsQuery,
  normalizePath,
  staticRedirects,
  withCurrentQuery,
  withoutEnglish,
} from '@/lib/redirects'
import { routes } from '@/lib/routes'

describe('normalizePath', () => {
  it('ignores case and trailing slashes, and decodes', () => {
    expect(normalizePath('/About-us/Our-History/')).toBe('/about-us/our-history')
    expect(normalizePath('/News//')).toBe('/news')
    expect(normalizePath('/%D0%9D%D0%BE%D0%B2%D0%B8%D0%BD%D0%B8')).toBe('/новини')
    expect(normalizePath('/')).toBe('/')
  })
})

describe('isSitePath', () => {
  it('knows the new site’s pages exactly as written', () => {
    expect(isSitePath('/')).toBe(true)
    expect(isSitePath('/courses/test-course-a')).toBe(true)
    expect(isSitePath('/about-us')).toBe(true)
    expect(isSitePath('/about-us/personal-data-gdpr')).toBe(true)
    expect(isSitePath(routes.languageProgram('german', 'adults'))).toBe(true)
    expect(isSitePath('/dev/tokens')).toBe(true)
    expect(isSitePath('/Vouchers')).toBe(false)
    expect(isSitePath('/courses/')).toBe(false)
    // Old addresses under a segment the new site shares go through the redirects.
    expect(isSitePath('/news/123/zaglavie')).toBe(false)
    expect(isSitePath('/language-education/language-educations-for-adults/english-language')).toBe(
      false,
    )
    expect(isSitePath('/language-education/language-education-for-adults/russian-language')).toBe(
      false,
    )
    expect(isSitePath('/about-us/our-history')).toBe(false)
    expect(isSitePath('/kursove')).toBe(false)
  })
})

describe('itemPageOf', () => {
  it('names the record a course’s, profession’s or article’s address is the page of', () => {
    expect(itemPageOf('/courses/test-course-a')).toEqual({
      collection: 'courses',
      slug: 'test-course-a',
    })
    expect(itemPageOf(`${routes.professions()}/test-profession-a`)).toEqual({
      collection: 'professions',
      slug: 'test-profession-a',
    })
    expect(itemPageOf('/news/test-article-a')).toEqual({
      collection: 'news',
      slug: 'test-article-a',
    })
    expect(itemPageOf('/news/123/zaglavie')).toBeNull()
    expect(itemPageOf('/courses/')).toBeNull()
    expect(itemPageOf(routes.professions())).toBeNull()
    expect(itemPageOf('/about-us')).toBeNull()
  })

  it('is not a fixed page, so a redirect stored for it can apply', () => {
    expect(isFixedPage(`${routes.professions()}/test-profession-a`)).toBe(false)
    expect(isSitePath(`${routes.professions()}/test-profession-a`)).toBe(true)
    expect(isFixedPage(routes.professions())).toBe(true)
  })
})

describe('the fixed redirects', () => {
  it('map the old site’s addresses that aren’t pages now', () => {
    expect(
      staticRedirects['/language-education/language-educations-for-adults/english-language'],
    ).toBe('/language-education/language-education-for-adults/english-language')
    expect(
      staticRedirects['/language-education/language-educations-for-adults/french-language-adults'],
    ).toBe('/language-education/language-education-for-adults/french-language')
    expect(staticRedirects['/language-education/language-educations-for-adults']).toBe(
      '/courses?auditoria=vazrastni',
    )
    expect(staticRedirects['/about-us/our-history']).toBe('/about-us#istoria')
    expect(staticRedirects['/professional-education']).toBe(
      '/professional-education/professions-and-specialty',
    )
  })

  it('never start at a page of the new site, which would loop', () => {
    expect(Object.keys(staticRedirects).filter(isSitePath)).toEqual([])
  })

  it('send the English copies to the Bulgarian page', () => {
    expect(withoutEnglish('/en/vouchers')).toBe('/vouchers')
    expect(withoutEnglish('/en/en/news')).toBe('/news')
    expect(withoutEnglish('/en')).toBe('/')
    expect(withoutEnglish('/english')).toBe('/english')
  })

  it('are written in their normalized form and lead to the new site in one hop', () => {
    for (const [from, to] of Object.entries(staticRedirects)) {
      expect(normalizePath(from)).toBe(from)
      expect(staticRedirects[normalizePath(to.split(/[?#]/)[0])]).toBeUndefined()
      expect(isSitePath(to.split(/[?#]/)[0]), to).toBe(true)
    }
  })

  it('cover every content page in the old site’s inventory, or it is a page now', () => {
    // News articles and courses get their redirects from the import (the redirects collection).
    const legacy = JSON.parse(
      readFileSync(new URL('../../scripts/import/legacy-urls.json', import.meta.url), 'utf8'),
    ) as { url: string }[]
    const articles = JSON.parse(readFileSync('seed/news.json', 'utf8')) as { legacyUrl: string }[]
    const courses = JSON.parse(readFileSync('seed/courses.json', 'utf8')) as {
      legacyUrls: string[]
    }[]
    const imported = new Set(
      [
        ...articles.map((item) => item.legacyUrl),
        ...courses.flatMap((item) => item.legacyUrls),
      ].map((url) => normalizePath(new URL(url).pathname)),
    )
    const missing = legacy
      .map((page) => withoutEnglish(normalizePath(new URL(page.url).pathname)))
      .filter((path) => !imported.has(path))
      .filter((path) => !staticRedirects[path] && !isSitePath(path))
    expect([...new Set(missing)]).toEqual([])
  })
})

describe('the legacy news archive', () => {
  it('maps all 68 three-article pages to the matching six-article pages', () => {
    for (let n = 1; n <= 68; n++) {
      expect(routes.news() + legacyNewsQuery(`?page=${n}`)).toBe(routes.news(Math.ceil(n / 2)))
    }
    expect(legacyNewsQuery('?page=2&utm_source=mail')).toBe('?utm_source=mail')
    expect(legacyNewsQuery('?page=35&utm_source=mail')).toBe('?page=18&utm_source=mail')
    for (const q of ['?page=69', '?page=-1', '?page=1&page=2', '?page=2.5']) {
      expect(legacyNewsQuery(q)).toBe(q)
    }
  })
})

describe('staging’s transliterated addresses', () => {
  it('go to the same page now, a course or an article with its slug', () => {
    expect(fromTransliterated('/kursove')).toBe('/courses')
    expect(fromTransliterated('/kursove/angliyski-ezik-b2')).toBe('/courses/angliyski-ezik-b2')
    expect(fromTransliterated('/novini/test')).toBe('/news/test')
    expect(fromTransliterated('/ezitsi/frenski/vazrastni')).toBe(
      '/language-education/language-education-for-adults/french-language',
    )
    expect(fromTransliterated('/ezitsi/ruski/vazrastni')).toBeUndefined()
    expect(fromTransliterated('/profesionalno-obuchenie/zemedeltsi')).toBe(
      routes.farmersProfession(),
    )
    expect(fromTransliterated('/poveritelnost')).toBe('/about-us/personal-data-gdpr')
    expect(fromTransliterated('/kursovete')).toBeUndefined()
    expect(fromTransliterated('/courses')).toBeUndefined()
  })

  it('keep their query, the news page under its new name', () => {
    expect(withCurrentQuery('?stranitsa=2')).toBe('?page=2')
    expect(withCurrentQuery('?kategoria=ezitsi&auditoria=vazrastni')).toBe(
      '?kategoria=ezitsi&auditoria=vazrastni',
    )
    expect(withCurrentQuery('')).toBe('')
  })
})
