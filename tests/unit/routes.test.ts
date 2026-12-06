import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  aboutSections,
  anchors,
  audienceSegments,
  audienceValues,
  contactLocations,
  courseAudienceSegments,
  courseCategories,
  courseFilterValues,
  courseFormatSegments,
  devRoutes,
  languageSegments,
  languageValues,
  queryParams,
  routes,
  segments,
} from '@/lib/routes'
import { slugify } from '@/lib/slug'

// The old site's pages (scripts/import/legacy-urls.json), as lowercase paths.
const legacy = new Set(
  (
    JSON.parse(readFileSync(join(process.cwd(), 'scripts/import/legacy-urls.json'), 'utf8')) as {
      url: string
    }[]
  ).map((page) => new URL(page.url).pathname.toLowerCase()),
)

describe('URL scheme', () => {
  // Query values, anchors and item slugs stay transliterated (Trello #30).
  it.each([
    [languageValues.english, 'Английски'],
    [languageValues.german, 'Немски'],
    [languageValues.french, 'Френски'],
    [languageValues.spanish, 'Испански'],
    [languageValues.italian, 'Италиански'],
    [languageValues.bulgarian, 'Български'],
    [languageValues.russian, 'Руски'],
    [audienceValues.adults, 'Възрастни'],
    [audienceValues.students, 'Ученици'],
    [queryParams.topic, 'Тема'],
    [queryParams.category, 'Категория'],
    [queryParams.from, 'От'],
    [queryParams.to, 'На'],
    [courseCategories.languages, 'Езици'],
    [courseCategories.exams, 'Изпити и сертификати'],
    [courseCategories.vocational, 'Професионално обучение'],
    [courseCategories.vouchers, 'Обучение с ваучери'],
    [courseCategories.teachers, 'Педагогически специалисти'],
    [courseCategories.farmers, 'Обучение за земеделци'],
    [courseCategories.computer, 'Компютърни курсове'],
    [courseAudienceSegments.companies, 'Фирми'],
    [courseFormatSegments['in-person'], 'Присъствено'],
    [courseFormatSegments.online, 'Онлайн'],
    [courseFilterValues.voucher, 'Ваучер'],
    [courseFilterValues.sortSoonest, 'Най-скоро'],
    [courseFilterValues.sortPrice, 'Цена'],
    [queryParams.audience, 'Аудитория'],
    [queryParams.language, 'Език'],
    [queryParams.format, 'Формат'],
    [queryParams.funding, 'Финансиране'],
    [queryParams.start, 'Начало'],
    [queryParams.sort, 'Сортиране'],
    [queryParams.shown, 'Показани'],
    [queryParams.course, 'Курс'],
    [anchors.certificates, 'Сертификати'],
    [aboutSections.history, 'История'],
    [aboutSections.standards, 'Стандарти'],
    [aboutSections.documents, 'Документи'],
    [aboutSections.projects, 'Проекти'],
    [contactLocations.plovdiv, 'Пловдив'],
    [contactLocations.sofia, 'София'],
  ])('%s is the slug of «%s»', (segment, word) => {
    expect(segment).toBe(slugify(word))
  })

  it('puts the section pages at the old site’s addresses, lowercased', () => {
    for (const path of [
      routes.courses(),
      routes.vouchers(),
      routes.professions(),
      routes.teachers(),
      routes.farmers(),
      routes.computerCourses(),
      routes.translations(),
      routes.news(),
      routes.contact(),
      routes.privacy(),
      routes.projects(),
      routes.languageProgram('english', 'students'),
      routes.languageProgram('russian', 'students'),
      routes.languageProgram('bulgarian', 'students'),
    ]) {
      expect(legacy, path).toContain(path)
    }
  })

  it('fixes the old spelling of the adults’ pages', () => {
    expect(routes.languageProgram('english', 'adults')).toBe(
      '/language-education/language-education-for-adults/english-language',
    )
    expect(routes.languageProgram('french', 'adults')).toBe(
      '/language-education/language-education-for-adults/french-language',
    )
    expect(legacy).toContain('/language-education/language-educations-for-adults/english-language')
  })

  it('names the pages the old site didn’t have in plain English', () => {
    expect([routes.about(), routes.cookies(), routes.search()]).toEqual([
      '/about-us',
      '/cookies',
      '/search',
    ])
  })
})

describe('routes', () => {
  it('builds the agreed paths', () => {
    expect(routes.home()).toBe('/')
    expect(routes.courses()).toBe('/courses')
    expect(routes.courses('languages')).toBe('/courses?kategoria=ezitsi')
    expect(routes.courses({ category: 'languages', audience: 'adults' })).toBe(
      '/courses?kategoria=ezitsi&auditoria=vazrastni',
    )
    expect(routes.course('angliyski-b1')).toBe('/courses/angliyski-b1')
    expect(routes.languageProgram('english', 'adults')).toBe(
      '/language-education/language-education-for-adults/english-language',
    )
    expect(routes.languageProgram('russian', 'students')).toBe(
      '/language-education/language-education-for-students/russian-language',
    )
    expect(routes.professions()).toBe('/professional-education/professions-and-specialty')
    expect(routes.teachers()).toBe('/professional-education/pedagogical-specialists')
    expect(routes.farmers()).toBe('/professional-education/training-for-farmers')
    expect(routes.newsArticle('test-article')).toBe('/news/test-article')
    expect(routes.privacy()).toBe('/about-us/personal-data-gdpr')
    expect(routes.cookies()).toBe('/cookies')
  })

  it('adds the page number to the news listing only after page 1', () => {
    expect(routes.news()).toBe('/news')
    expect(routes.news(1)).toBe('/news')
    expect(routes.news(3)).toBe('/news?page=3')
  })

  it('links About sections as anchors', () => {
    expect(routes.about()).toBe('/about-us')
    expect(routes.about('history')).toBe('/about-us#istoria')
  })

  it('preselects the contact topic only when one is given', () => {
    expect(routes.contact()).toBe('/contact-us')
    expect(routes.contact('prevodi')).toBe('/contact-us?tema=prevodi')
    expect(routes.contact('prevodi', { from: 'balgarski', to: 'nemski' })).toBe(
      '/contact-us?tema=prevodi&ot=balgarski&na=nemski',
    )
    expect(routes.contactLocation('sofia')).toBe('/contact-us#sofia')
    expect(routes.enrol('angliyski-ezik-b2')).toBe(
      '/contact-us?tema=kursove&kurs=angliyski-ezik-b2',
    )
    expect(routes.enrol('angliyski-ezik-b2', true)).toBe(
      '/contact-us?tema=vaucheri&kurs=angliyski-ezik-b2',
    )
  })

  it('encodes the search query', () => {
    expect(routes.search()).toBe('/search')
    expect(routes.search('немски & B2')).toBe(
      '/search?q=%D0%BD%D0%B5%D0%BC%D1%81%D0%BA%D0%B8+%26+B2',
    )
  })

  it('only allows Russian for students', () => {
    // @ts-expect-error Russian has no adults page.
    routes.languageProgram('russian', 'adults')
  })
})

describe('route folders', () => {
  const appDir = join(process.cwd(), 'src/app/(frontend)')
  const known = new Set<string>([
    ...Object.values(segments),
    ...Object.values(languageSegments),
    ...Object.values(audienceSegments),
    ...Object.values(devRoutes).flatMap((path) => path.split('/').filter(Boolean)),
  ])

  // Route groups (x), dynamic [x], private _x and parallel @x folders aren't URL segments.
  function routeFolders(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((entry) => {
        const nested = routeFolders(join(dir, entry.name))
        return /^[([_@]/.test(entry.name) ? nested : [entry.name, ...nested]
      })
  }

  it('uses only segments from routes.ts', () => {
    expect(routeFolders(appDir).filter((name) => !known.has(name))).toEqual([])
  })
})
