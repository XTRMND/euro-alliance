import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Course } from '@/payload-types'

// A profession's courses (Trello #27) against a real database, with an obviously fake profession
// (code 021101, a real one no seed uses: the code is picked from НАПОО's list since v0.93.0) and courses that this file removes again.

let payload: Payload
let profession: number
const created: number[] = []

let count = 0
const course = async (data: Partial<Course>) => {
  count += 1
  const doc = await payload.create({
    collection: 'courses',
    locale: 'bg',
    data: {
      title: `Тестов курс по професия ${count}`,
      category: 'farmers',
      topic: 'farming',
      ...data,
    },
  })
  created.push(doc.id)
  return doc
}

const refusal = async (data: Partial<Course>) => {
  try {
    await course({ _status: 'published', ...data })
  } catch (error) {
    return JSON.stringify((error as { data?: unknown }).data ?? String(error))
  }
  return null
}

beforeAll(async () => {
  payload = await getPayload({ config })
  const doc = await payload.create({
    collection: 'professions',
    locale: 'bg',
    data: {
      _status: 'published',
      directionCode: '999',
      directionName: 'Тестово направление',
      name: 'Тестова професия',
      code: '021101',
      degrees: [{ degree: 'II', fullHours: 100 }, { degree: 'III' }],
    },
  })
  profession = doc.id
})

afterAll(async () => {
  for (const id of created) await payload.delete({ collection: 'courses', id })
  await payload.delete({ collection: 'professions', id: profession })
  await payload.destroy()
})

describe('a profession’s code', () => {
  it('is picked from НАПОО’s list, and the direction follows from it', async () => {
    const doc = await payload.findByID({ collection: 'professions', id: profession, locale: 'bg' })
    // Created with «999» and «Тестово направление»: the list's own.
    expect(doc.directionCode).toBe('021')
    expect(doc.directionName).toBe('Изкуства')
    await expect(
      payload.create({
        collection: 'professions',
        locale: 'bg',
        data: {
          _status: 'published',
          directionCode: '999',
          directionName: 'Тестово направление',
          name: 'Тестова професия без код',
          code: '999999',
          degrees: [{ degree: 'I' }],
        },
      }),
    ).rejects.toThrow()
  })
})

describe('a profession’s course', () => {
  it('needs a profession, a degree and a scope', async () => {
    expect(await refusal({})).toContain('Изберете професията.')
    const noDegree = await refusal({ profession })
    expect(noDegree).toContain('Изберете степента.')
    expect(noDegree).toContain('Изберете цяла професия или част от нея.')
  })

  it('takes only a degree its profession has', async () => {
    expect(await refusal({ profession, degree: 'I', scope: 'part' })).toContain(
      'Професията няма тази степен.',
    )
    const saved = await course({ profession, degree: 'III', scope: 'part', _status: 'published' })
    expect(saved.degree).toBe('III')
  })

  it('for the whole profession, is never shorter than the degree’s hours', async () => {
    expect(
      await refusal({ profession, degree: 'II', scope: 'whole', hours: { total: 80 } }),
    ).toContain('Цялата професия в II степен е 100 ч.')
    const part = await course({
      profession,
      degree: 'II',
      scope: 'part',
      hours: { total: 50, theory: 20, practice: 30 },
      subjects: [{ name: 'Тестов предмет', hours: 50 }],
      _status: 'published',
    })
    expect(part.hours?.total).toBe(50)
    const whole = await course({
      profession,
      degree: 'II',
      scope: 'whole',
      hours: { total: 100 },
      _status: 'published',
    })
    expect(whole.scope).toBe('whole')
  })

  it('from the old site needs a profession too, now that the old ЦПО courses are merged', async () => {
    await expect(course({ originalTitle: 'ТЕСТОВ КУРС', _status: 'published' })).rejects.toThrow()
  })

  it('is listed in its profession’s form, and a language course never needs one', async () => {
    const found = await payload.findByID({
      collection: 'professions',
      id: profession,
      depth: 0,
      joins: { courses: { limit: 50 } },
    })
    expect(found.courses?.docs?.length).toBeGreaterThanOrEqual(3)

    const language = await course({ category: 'languages', topic: 'english', _status: 'published' })
    expect(language.profession ?? null).toBeNull()
  })
})
