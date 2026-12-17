import config from '@payload-config'
import { getPayload, type Payload, ValidationError } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// v0.94.0: a «Подчертана фраза» that isn't in its heading is refused on save, from the admin or
// a script. The refused write changes nothing.

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

describe('a «Подчертана фраза»', () => {
  it('outside its heading is refused, with why', async () => {
    const before = await payload.findGlobal({ slug: 'contact', locale: 'bg' })
    const write = payload.updateGlobal({
      slug: 'contact',
      locale: 'bg',
      data: { hero: { ...before.hero, title: 'Тестово заглавие', highlight: 'Тестова липса' } },
    })
    await expect(write).rejects.toBeInstanceOf(ValidationError)
    await expect(write).rejects.toThrow(/Подчертана фраза/)
    const after = await payload.findGlobal({ slug: 'contact', locale: 'bg' })
    expect(after.hero?.title).toBe(before.hero?.title)
  })
})
