import config from '@payload-config'
import { getPayload, type Payload, ValidationError } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'
import { routes } from '@/lib/routes'

// The redirects collection (src/collections/Redirects.ts) since the section pages took the old
// site's addresses (Trello #30): a page of the site can't be redirected, and no target redirects
// again, staging's transliterated addresses included. A course's, profession's or article's
// address can be, once nothing is shown there (v0.105.0). Whatever is stored is deleted again.

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

/** The field messages a create is refused with (none if it was stored, which it never should be). */
async function refusal(from: string, to: string): Promise<string> {
  try {
    const doc = await payload.create({
      collection: 'redirects',
      data: { from, to, source: 'manual' },
    })
    await payload.delete({ collection: 'redirects', id: doc.id })
    return ''
  } catch (error) {
    return (error as ValidationError).data.errors.map((e) => `${e.path}: ${e.message}`).join('; ')
  }
}

describe('a redirect', () => {
  it('is refused from a page of the site, in any case', async () => {
    expect(await refusal('/Vouchers', routes.about())).toMatch(/^from: .*страница на сайта/)
    expect(
      await refusal('/Language-Education/Language-Education-For-Students/English-Language', '/'),
    ).toMatch(/^from: .*страница на сайта/)
  })

  it('is taken from a course’s, profession’s or article’s address once nothing is shown there', async () => {
    expect(await refusal(`${routes.professions()}/test-profesiya-a`, routes.professions())).toBe('')
    const news = await payload.create({
      collection: 'news',
      locale: 'bg',
      data: {
        title: 'Тестова новина за пренасочване',
        slug: 'testova-novina-za-prenasochvane',
        date: '2099-01-01T12:00:00.000Z',
        _status: 'published',
      },
    })
    try {
      expect(
        await refusal(routes.newsArticle('testova-novina-za-prenasochvane'), routes.news()),
      ).toMatch(/^from: .*вече не се показва/)
      await payload.update({
        collection: 'news',
        id: news.id,
        locale: 'bg',
        data: { _status: 'draft' },
      })
      expect(
        await refusal(routes.newsArticle('testova-novina-za-prenasochvane'), routes.news()),
      ).toBe('')
    } finally {
      await payload.delete({ collection: 'news', id: news.id })
    }
  })

  it('is refused to an address that redirects again', async () => {
    expect(await refusal('/test-stara-stranitsa-a', '/kursove')).toMatch(/^to: .*посочете крайния/)
    expect(await refusal('/test-stara-stranitsa-b', '/About-us/Our-History')).toMatch(
      /^to: .*посочете крайния/,
    )
  })
})
