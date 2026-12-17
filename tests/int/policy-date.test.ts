import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startOfTodayInSofia } from '@/lib/format'

// v0.96.1: a policy's «Последна актуализация» follows a change of its text (the user,
// 17.12.2026: the text promises it, and it showed only when set by hand).

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.destroy()
})

const day = (value?: string | null) => value?.slice(0, 10)

describe('a policy’s «Последна актуализация»', () => {
  it('is today after its text changes, stays otherwise, and keeps a date set by hand', async () => {
    const { docs } = await payload.find({
      collection: 'legal-pages',
      where: { page: { equals: 'cookies' } },
      locale: 'bg',
      limit: 1,
    })
    // The test database isn't seeded: a policy of its own when there's none.
    const created = docs[0]
      ? undefined
      : await payload.create({
          collection: 'legal-pages',
          locale: 'bg',
          data: {
            page: 'cookies',
            title: 'Тестова политика',
            kicker: 'Тестов ред',
            sections: [],
            _status: 'published',
          },
        })
    const policy = docs[0] ?? created!
    expect(day(policy.updatedOn), 'a new policy is dated today').toBeTruthy()
    const earlier = '2026-01-14T22:00:00.000Z'
    const today = day(startOfTodayInSofia())
    try {
      // A save that changes nothing a visitor reads keeps the date.
      const kept = await payload.update({
        collection: 'legal-pages',
        id: policy.id,
        locale: 'bg',
        data: { updatedOn: earlier },
      })
      expect(day(kept.updatedOn)).toBe(day(earlier))
      const same = await payload.update({
        collection: 'legal-pages',
        id: policy.id,
        locale: 'bg',
        data: { kicker: kept.kicker },
      })
      expect(day(same.updatedOn)).toBe(day(earlier))

      // A changed text moves it to today.
      const changed = await payload.update({
        collection: 'legal-pages',
        id: policy.id,
        locale: 'bg',
        data: { kicker: `${kept.kicker ?? ''} тест` },
      })
      expect(day(changed.updatedOn)).toBe(today)

      // A date set in the same save as the text wins.
      const byHand = await payload.update({
        collection: 'legal-pages',
        id: policy.id,
        locale: 'bg',
        data: { kicker: policy.kicker, updatedOn: earlier },
      })
      expect(day(byHand.updatedOn)).toBe(day(earlier))
    } finally {
      if (created) {
        await payload.delete({ collection: 'legal-pages', id: created.id })
        return
      }
      await payload.update({
        collection: 'legal-pages',
        id: policy.id,
        locale: 'bg',
        data: { kicker: policy.kicker, updatedOn: policy.updatedOn },
      })
    }
  })
})
