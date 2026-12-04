import config from '@payload-config'
import { getPayload, type Payload, ValidationError } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'
import { routes } from '@/lib/routes'

// The redirects collection (src/collections/Redirects.ts) since the section pages took the old
// site's addresses (Trello #30): a page of the site can't be redirected, and no target redirects
// again, staging's transliterated addresses included. Nothing is stored: every create is refused.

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

  it('is refused to an address that redirects again', async () => {
    expect(await refusal('/test-stara-stranitsa-a', '/kursove')).toMatch(/^to: .*посочете крайния/)
    expect(await refusal('/test-stara-stranitsa-b', '/About-us/Our-History')).toMatch(
      /^to: .*посочете крайния/,
    )
  })
})
