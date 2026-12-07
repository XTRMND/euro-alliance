import config from '@payload-config'
import { createLocalReq, getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { emptyCourseFilters } from '@/lib/course-filters'
import { findCourse, findCourses } from '@/lib/course-query'
import { routes } from '@/lib/routes'
import { findSearchRecords } from '@/lib/search-records'
import { setAvailability } from '@/lib/set-availability'
import type { Course } from '@/payload-types'

// «Провежда се» (Trello #28) against a real database, with obviously fake courses (year 2099,
// /Courses/99998) that this file removes again.

let payload: Payload
const created: number[] = []
const today = '2099-01-10T22:00:00.000Z'
const legacyUrl = 'https://euro-alliance.net/Courses/99998/TEST-KURS'
const from = '/courses/99998/test-kurs'

const make = async (title: string, data: Partial<Course> = {}) => {
  const course = await payload.create({
    collection: 'courses',
    locale: 'bg',
    data: { title, category: 'languages', topic: 'english', _status: 'published', ...data },
  })
  created.push(course.id)
  await payload.create({
    collection: 'groups',
    locale: 'bg',
    data: { course: course.id, start: '2099-02-01T12:00:00.000Z' },
  })
  await payload.create({
    collection: 'prices',
    data: { course: course.id, price: 100, currency: 'EUR' },
  })
  return course
}

const listed = async () =>
  (await findCourses(payload, { ...emptyCourseFilters, shown: 500 }, today)).docs.map(
    (course) => course.title,
  )

const redirect = async () =>
  (
    await payload.find({
      collection: 'redirects',
      where: { from: { equals: from } },
      limit: 1,
      depth: 0,
    })
  ).docs[0]

const set = async (collection: 'courses' | 'professions', id: number, value: string) =>
  setAvailability(await createLocalReq({}, payload), collection, id, value as 'running')

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  for (const id of created) await payload.delete({ collection: 'courses', id })
  const left = await redirect()
  if (left) await payload.delete({ collection: 'redirects', id: left.id })
  await payload.destroy()
})

describe('a course switched off', () => {
  it('with its notice: out of the lists and the search, its page without groups or prices', async () => {
    const course = await make('Тест на пауза', { slug: 'test-na-pauza' })
    expect(await listed()).toContain('Тест на пауза')

    await set('courses', course.id, 'paused')

    expect(await listed()).not.toContain('Тест на пауза')
    const page = await findCourse(payload, 'test-na-pauza')
    expect(page?.availability).toBe('paused')
    expect(page?.groups).toEqual([])
    expect(page?.prices).toEqual([])
    const urls = (await findSearchRecords(payload)).map((record) => record.url)
    expect(urls).not.toContain(routes.course('test-na-pauza'))

    await set('courses', course.id, 'running')
    expect(await listed()).toContain('Тест на пауза')
    expect((await findCourse(payload, 'test-na-pauza'))?.groups).toHaveLength(1)
  })

  it('altogether: no page, and its old address stops redirecting until it runs again', async () => {
    const course = await make('Тест скрит', { slug: 'test-skrit', legacyUrl })
    expect((await redirect())?.to).toBe(routes.course('test-skrit'))

    await set('courses', course.id, 'hidden')

    expect(await findCourse(payload, 'test-skrit')).toBeNull()
    expect(await listed()).not.toContain('Тест скрит')
    expect(await redirect()).toBeUndefined()
    // Still published in the admin.
    const stored = await payload.findByID({ collection: 'courses', id: course.id, depth: 0 })
    expect([stored._status, stored.availability]).toEqual(['published', 'hidden'])

    await set('courses', course.id, 'running')
    expect((await findCourse(payload, 'test-skrit'))?.title).toBe('Тест скрит')
    expect((await redirect())?.to).toBe(routes.course('test-skrit'))
  })

  it('keeps an editor’s draft as the latest version', async () => {
    const course = await make('Тест с чернова', { slug: 'test-s-chernova' })
    await payload.update({
      collection: 'courses',
      id: course.id,
      locale: 'bg',
      draft: true,
      data: { title: 'Тест с чернова (нова)' },
    })

    await set('courses', course.id, 'paused')

    const live = await payload.findByID({ collection: 'courses', id: course.id, depth: 0 })
    expect([live.title, live._status, live.availability]).toEqual([
      'Тест с чернова',
      'published',
      'paused',
    ])
    const latest = await payload.findByID({
      collection: 'courses',
      id: course.id,
      depth: 0,
      draft: true,
    })
    expect([latest.title, latest._status, latest.availability]).toEqual([
      'Тест с чернова (нова)',
      'draft',
      'paused',
    ])
  })
})

describe('a profession switched off', () => {
  it('stays on the ЦПО page with its notice, or leaves it altogether', async () => {
    const profession = await payload.create({
      collection: 'professions',
      locale: 'bg',
      data: {
        _status: 'published',
        directionCode: '999',
        directionName: 'Тестово направление',
        name: 'Тестова професия',
        code: '999999',
        degrees: [{ degree: 'I' }],
      },
    })
    const visible = async () =>
      (
        await payload.find({
          collection: 'professions',
          where: { code: { equals: '999999' } },
          overrideAccess: false,
        })
      ).docs.map((doc) => doc.availability)
    try {
      expect(await visible()).toEqual(['running'])
      await set('professions', profession.id, 'paused')
      expect(await visible()).toEqual(['paused'])
      await set('professions', profession.id, 'hidden')
      expect(await visible()).toEqual([])
    } finally {
      await payload.delete({ collection: 'professions', id: profession.id })
    }
  })
})

describe('a profession switched off switches off its courses', () => {
  it('paused: out of the lists and the search, the page with its notice; hidden: no page; back on: as before', async () => {
    const profession = await payload.create({
      collection: 'professions',
      locale: 'bg',
      data: {
        _status: 'published',
        directionCode: '998',
        directionName: 'Тестово направление',
        name: 'Тестова професия с курс',
        code: '999998',
        degrees: [{ degree: 'II' }],
      },
    })
    try {
      const course = await make('Тест по професия', {
        slug: 'test-po-profesia',
        category: 'vocational',
        topic: 'professional',
        profession: profession.id,
        degree: 'II',
        scope: 'part',
      })
      const searched = async () =>
        (await findSearchRecords(payload)).some(
          (record) => record.source === `courses:${course.id}`,
        )
      const page = () => findCourse(payload, 'test-po-profesia')

      expect(await listed()).toContain('Тест по професия')
      expect(await searched()).toBe(true)
      expect((await page())?.availability ?? 'running').toBe('running')

      await set('professions', profession.id, 'paused')
      expect(await listed()).not.toContain('Тест по професия')
      expect(await searched()).toBe(false)
      expect((await page())?.availability).toBe('paused')

      await set('professions', profession.id, 'hidden')
      expect(await listed()).not.toContain('Тест по професия')
      expect(await page()).toBeNull()

      // The course's own switch was never touched: turning the profession on restores it.
      const stored = await payload.findByID({ collection: 'courses', id: course.id, depth: 0 })
      expect(stored.availability ?? 'running').toBe('running')
      await set('professions', profession.id, 'running')
      expect(await listed()).toContain('Тест по професия')
      expect(await searched()).toBe(true)
      expect((await page())?.availability ?? 'running').toBe('running')
    } finally {
      const id = created.pop()
      if (id) await payload.delete({ collection: 'courses', id })
      await payload.delete({ collection: 'professions', id: profession.id })
    }
  })
})
