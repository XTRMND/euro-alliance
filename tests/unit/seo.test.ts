import { afterEach, describe, expect, it, vi } from 'vitest'
import robots from '@/app/robots'
import type { SiteCourse } from '@/lib/course-state'
import { courseLd, courseListLd, newsArticleLd } from '@/lib/structured-data'
import type { News, Site } from '@/payload-types'

vi.mock('@/lib/cms', () => ({}))

const origin = 'https://euro-alliance.net'
afterEach(() => vi.unstubAllEnvs())

describe('robots.txt', () => {
  it.each([undefined, 'false', '1'])('blocks crawling when ALLOW_INDEXING is %s', (value) => {
    vi.stubEnv('ALLOW_INDEXING', value)
    expect(robots()).toEqual({ rules: [{ userAgent: '*', disallow: '/' }] })
  })

  it('lets crawlers read noindex pages and public images in production', () => {
    vi.stubEnv('ALLOW_INDEXING', 'true')
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin + '/')
    expect(robots()).toEqual({
      rules: [
        {
          userAgent: '*',
          allow: ['/', '/api/media/file/', '/api/media-tints/file/'],
          disallow: '/api/',
        },
      ],
      sitemap: origin + '/sitemap.xml',
    })
  })
})

describe('structured data', () => {
  const courses = ['b', 'c', 'a'].map(
    (slug) =>
      ({
        slug,
        title: slug,
        description: slug,
        groups: [],
        prices: [],
      }) as unknown as SiteCourse,
  )

  it('names the school on detail pages without requiring a second page', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin)
    const site = { name: 'School' } as Site
    const school = {
      '@type': 'EducationalOrganization',
      '@id': origin + '/#organization',
      name: site.name,
      url: origin + '/',
    }
    expect(courseLd(courses[0], '2026-12-23', site).provider).toEqual(school)
    expect(newsArticleLd({ title: 'News' } as News, site)).toMatchObject({
      author: school,
      publisher: school,
    })
  })

  it('lists at least three complete cards in the same order as the page', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin)
    expect(courseListLd(courses.slice(1))).toBeNull()
    expect(courseListLd([...courses, { ...courses[0], description: '' }])).toBeNull()
    expect(courseListLd(courses)).toMatchObject({
      '@type': 'ItemList',
      itemListElement: courses.map(({ slug }, i) => ({
        position: i + 1,
        url: origin + '/courses/' + slug,
      })),
    })
  })
})
