import config from '@payload-config'
import { createLocalReq, getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getTeacherProgrammes } from '@/lib/cms'
import { findSearchRecords } from '@/lib/search-records'
import { refusal, setAvailability } from '@/lib/set-availability'
import { visibleUnder } from '@/lib/visible-under'
import { seed } from '@/seed'

// Trello #61 against a real database: every course can be hidden; a profession, or a programme's
// page with its own courses, can be hidden only once everything under it is. Courses here are
// obviously fake and removed again.

let payload: Payload
const courses: number[] = []
let profession: number
let teachers: number
let computer: number
let vouchers: number
const anonymous = { overrideAccess: false }

const req = () => createLocalReq({}, payload)
const set = async (
  collection: Parameters<typeof setAvailability>[1],
  id: number,
  value: 'running' | 'paused' | 'hidden',
) => setAvailability(await req(), collection, id, value)
const why = async (
  collection: Parameters<typeof refusal>[1],
  id: number,
  value: 'running' | 'paused' | 'hidden',
) => (await refusal(await req(), collection, id, value))?.reason ?? null

const course = async (title: string, data: Record<string, unknown>) => {
  const doc = await payload.create({
    collection: 'courses',
    locale: 'bg',
    data: { title, topic: 'english', _status: 'published', ...data } as never,
  })
  courses.push(doc.id)
  return doc.id
}
const programOf = async (type: 'teachers' | 'computer' | 'vouchers') =>
  (await payload.find({ collection: 'programs', where: { type: { equals: type } }, depth: 0 }))
    .docs[0]!.id

beforeAll(async () => {
  payload = await getPayload({ config })
  await seed(payload)
  const made = await payload.create({
    collection: 'professions',
    locale: 'bg',
    data: {
      _status: 'published',
      directionCode: '999',
      directionName: 'Тестово направление',
      name: 'Тестова професия за скриване',
      code: '999997',
      slug: 'testova-profesia-za-skrivane',
      degrees: [{ degree: 'II' }],
    },
  })
  profession = made.id
  ;[teachers, computer, vouchers] = await Promise.all([
    programOf('teachers'),
    programOf('computer'),
    programOf('vouchers'),
  ])
})

afterAll(async () => {
  for (const id of courses) await payload.delete({ collection: 'courses', id })
  await payload.delete({ collection: 'professions', id: profession })
  await set('programs', teachers, 'running')
  await set('programs', computer, 'running')
  await payload.update({
    collection: 'teacher-programmes',
    where: { id: { exists: true } },
    data: { availability: 'running' },
  })
  await payload.destroy()
})

describe('a profession', () => {
  it('can be switched off only once every course under it is', async () => {
    const own = { category: 'vocational', profession, degree: 'II', scope: 'part' }
    const first = await course('Test course A', own)
    const second = await course('Test course B', own)
    expect((await visibleUnder(payload, 'professions', profession)).courses).toBe(2)
    expect(await why('professions', profession, 'hidden')).toBe('visible')
    expect(await why('professions', profession, 'paused')).toBe('visible')

    await set('courses', first, 'hidden')
    expect((await visibleUnder(payload, 'professions', profession)).courses).toBe(1)
    expect(await why('professions', profession, 'hidden')).toBe('visible')

    // Left with its notice counts as off too: its card is gone from the profession's page.
    await set('courses', second, 'paused')
    expect((await visibleUnder(payload, 'professions', profession)).courses).toBe(0)
    expect(await why('professions', profession, 'hidden')).toBeNull()
    expect(await why('professions', profession, 'paused')).toBeNull()
  })

  it("hidden leaves the site; a course shown again doesn't bring it back", async () => {
    await set('professions', profession, 'hidden')
    const read = () =>
      payload.find({
        collection: 'professions',
        where: { id: { equals: profession } },
        depth: 0,
        ...anonymous,
      })
    expect((await read()).totalDocs).toBe(0)
    const urls = (await findSearchRecords(payload)).map((record) => record.url)
    expect(urls.some((url) => url.includes('testova-profesia-za-skrivane'))).toBe(false)

    await set('courses', courses[0], 'running')
    expect((await read()).totalDocs).toBe(0)
    // Switching back on is never refused, whatever is under it.
    expect(await why('professions', profession, 'running')).toBeNull()
    await set('professions', profession, 'running')
    expect((await read()).totalDocs).toBe(1)
  })
})

describe("a programme's page", () => {
  it('with its own courses can be hidden once they are: «Компютърно обучение»', async () => {
    const id = await course('Test course C', { category: 'computer' })
    expect(await why('programs', computer, 'hidden')).toBe('visible')
    await set('courses', id, 'hidden')
    expect(await why('programs', computer, 'hidden')).toBeNull()

    await set('programs', computer, 'hidden')
    const read = () =>
      payload.find({ collection: 'programs', where: { id: { equals: computer } }, ...anonymous })
    expect((await read()).totalDocs).toBe(0)
    const urls = (await findSearchRecords(payload)).map((record) => record.url)
    expect(urls).not.toContain('/computer-education')
    await set('programs', computer, 'running')
    expect((await read()).totalDocs).toBe(1)
  })

  it('has no «with a notice»: only altogether', async () => {
    expect(await why('programs', computer, 'paused')).toBe('Invalid availability')
    expect(await why('teacher-programmes', 1, 'paused')).toBe('Invalid availability')
  })

  it("without courses of its own can't be hidden: «Обучение с ваучери»", async () => {
    expect(await why('programs', vouchers, 'hidden')).toBe('Not hideable')
  })
})

describe('«Педагогически специалисти»', () => {
  it("lists the programmes that aren't hidden, and can be hidden once none is left", async () => {
    const all = await payload.find({
      collection: 'teacher-programmes',
      depth: 0,
      pagination: false,
    })
    expect(all.totalDocs).toBe(29)
    expect((await visibleUnder(payload, 'programs', teachers)).programmes).toBe(29)
    expect(await why('programs', teachers, 'hidden')).toBe('visible')

    await set('teacher-programmes', all.docs[0]!.id, 'hidden')
    const listed = await payload.find({
      collection: 'teacher-programmes',
      pagination: false,
      depth: 0,
      ...anonymous,
    })
    expect(listed.totalDocs).toBe(28)
    expect(listed.docs.map((doc) => doc.id)).not.toContain(all.docs[0]!.id)
    expect(await why('programs', teachers, 'hidden')).toBe('visible')

    for (const doc of all.docs.slice(1)) await set('teacher-programmes', doc.id, 'hidden')
    expect((await visibleUnder(payload, 'programs', teachers)).programmes).toBe(0)
    expect(await why('programs', teachers, 'hidden')).toBeNull()
    // A teachers' course still on the site keeps the page, too.
    const id = await course('Test course D', { category: 'teachers' })
    expect(await why('programs', teachers, 'hidden')).toBe('visible')
    await set('courses', id, 'hidden')
    expect(await why('programs', teachers, 'hidden')).toBeNull()
  })
})

describe('everything visible before stays visible', () => {
  it('reads a record without the switch as running', async () => {
    const programs = await payload.find({ collection: 'programs', pagination: false, depth: 0 })
    expect(programs.docs.every((doc) => (doc.availability ?? 'running') === 'running')).toBe(true)
    expect(typeof getTeacherProgrammes).toBe('function')
  })
})
