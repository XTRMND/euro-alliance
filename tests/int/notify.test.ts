import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { deleteExpiredInquiries, retentionCutoff } from '@/jobs/retention'
import { consentVersion, type NotifyInput } from '@/lib/notify'
import { submitNotify } from '@/lib/notify-submit'
import { seed } from '@/seed'

// «Уведоми ме»'s server side against a real database (Trello #55, the security review's points
// 3, 8, 10 and 11): the target, one row per address and target, the same answer for a repeat and
// for a bot, who may read the list, and retention. Addresses here are obviously fake.

let payload: Payload
let program: number
const started = Date.now() - 60_000
const anonymous = { overrideAccess: false }

const request = (email: string, target: NotifyInput['target']): NotifyInput => ({
  email,
  target,
  website: '',
  startedAt: started,
})
const rows = async (email?: string) =>
  (
    await payload.find({
      collection: 'notify-requests',
      where: email ? { email: { equals: email } } : {},
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
  ).docs

beforeAll(async () => {
  payload = await getPayload({ config })
  await seed(payload)
  const { docs } = await payload.find({
    collection: 'programs',
    where: { type: { equals: 'teachers' } },
    depth: 0,
  })
  program = docs[0]!.id
})

afterAll(async () => {
  await payload.delete({
    collection: 'notify-requests',
    where: { id: { exists: true } },
    overrideAccess: true,
  })
  await payload.delete({
    collection: 'courses',
    where: { slug: { in: ['test-notify-draft', 'test-notify-published'] } },
    overrideAccess: true,
  })
})

describe('a request', () => {
  it('is stored with its programme, the consent’s time and wording, and nothing else', async () => {
    const outcome = await submitNotify(
      payload,
      request('test-one@example.com', { kind: 'program', id: program }),
    )
    expect(outcome).toBe('sent')
    const [row] = await rows('test-one@example.com')
    expect(row).toMatchObject({
      email: 'test-one@example.com',
      program,
      course: null,
      targetKey: `program:${program}`,
      status: 'waiting',
      consentVersion,
    })
    expect(Math.abs(new Date(row.consentAt).getTime() - Date.now())).toBeLessThan(60_000)
    // Only the fields the card lists: no address of the visitor's machine, no page, no name.
    expect(Object.keys(row).sort()).toEqual(
      [
        'id',
        'status',
        'email',
        'course',
        'program',
        'targetKey',
        'consentAt',
        'consentVersion',
        'createdAt',
        'updatedAt',
      ].sort(),
    )
  })

  it('made twice is one row, and the visitor gets the same answer', async () => {
    const again = request('test-twice@example.com', { kind: 'program', id: program })
    expect(await submitNotify(payload, again)).toBe('sent')
    expect(await submitNotify(payload, again)).toBe('sent')
    expect(await rows('test-twice@example.com')).toHaveLength(1)
  })

  it('made twice at the same moment is still one row', async () => {
    const both = request('test-race@example.com', { kind: 'program', id: program })
    const outcomes = await Promise.all([submitNotify(payload, both), submitNotify(payload, both)])
    expect(outcomes).toEqual(['sent', 'sent'])
    expect(await rows('test-race@example.com')).toHaveLength(1)
  })

  it('is refused by the database itself when the pair repeats', async () => {
    const data = {
      email: 'test-index@example.com',
      program,
      targetKey: `program:${program}`,
      consentAt: new Date().toISOString(),
      consentVersion,
      status: 'waiting' as const,
    }
    await payload.create({ collection: 'notify-requests', data, overrideAccess: true })
    await expect(
      payload.create({ collection: 'notify-requests', data, overrideAccess: true }),
    ).rejects.toThrow()
  })

  it('from a bot gets the same answer and stores nothing', async () => {
    const target = { kind: 'program', id: program } as const
    const filled = { ...request('test-bot@example.com', target), website: 'https://example.com' }
    const fast = { ...request('test-fast@example.com', target), startedAt: Date.now() }
    expect(await submitNotify(payload, filled)).toBe('sent')
    expect(await submitNotify(payload, fast)).toBe('sent')
    expect(await rows('test-bot@example.com')).toHaveLength(0)
    expect(await rows('test-fast@example.com')).toHaveLength(0)
  })
})

describe('the target', () => {
  it('must be a published course or programme', async () => {
    const base = {
      title: 'Test course A',
      language: 'english' as const,
      audience: 'adults' as const,
      topic: 'english' as const,
      category: 'languages' as const,
    }
    await payload.create({
      collection: 'courses',
      data: { ...base, slug: 'test-notify-draft', _status: 'draft' },
      overrideAccess: true,
    })
    const published = await payload.create({
      collection: 'courses',
      data: {
        ...base,
        title: 'Test course B',
        slug: 'test-notify-published',
        _status: 'published',
      },
      overrideAccess: true,
    })

    const to = (target: NotifyInput['target']) =>
      submitNotify(payload, request('test-target@example.com', target))
    expect(await to({ kind: 'course', slug: 'test-notify-draft' })).toBe('error')
    expect(await to({ kind: 'course', slug: 'test-no-such-course' })).toBe('error')
    expect(await to({ kind: 'program', id: 999_999 })).toBe('error')
    expect(await rows('test-target@example.com')).toHaveLength(0)

    expect(await to({ kind: 'course', slug: 'test-notify-published' })).toBe('sent')
    const [row] = await rows('test-target@example.com')
    expect(row).toMatchObject({
      course: published.id,
      program: null,
      targetKey: `course:${published.id}`,
    })
  })
})

describe('the list', () => {
  it('is closed to the public: no read, create, update or delete', async () => {
    const [row] = await rows('test-one@example.com')
    await expect(payload.find({ collection: 'notify-requests', ...anonymous })).rejects.toThrow()
    await expect(
      payload.create({
        collection: 'notify-requests',
        data: {
          email: 'test-public@example.com',
          targetKey: 'program:1',
          consentAt: new Date().toISOString(),
          consentVersion,
          status: 'waiting',
        },
        ...anonymous,
      }),
    ).rejects.toThrow()
    await expect(
      payload.update({
        collection: 'notify-requests',
        id: row.id,
        data: { status: 'notified' },
        ...anonymous,
      }),
    ).rejects.toThrow()
    await expect(
      payload.delete({ collection: 'notify-requests', id: row.id, ...anonymous }),
    ).rejects.toThrow()
  })

  it('lets staff mark a row notified but not change what the visitor left', async () => {
    const staff = await payload.create({
      collection: 'users',
      data: { email: 'notify-editor@test.invalid', password: 'test-password-3', role: 'editor' },
      overrideAccess: true,
    })
    const [row] = await rows('test-one@example.com')
    // Not even staff create a row through the API: only the form's action does.
    await expect(
      payload.create({
        collection: 'notify-requests',
        data: {
          email: 'test-staff@example.com',
          targetKey: 'program:1',
          consentAt: new Date().toISOString(),
          consentVersion,
          status: 'waiting',
        },
        overrideAccess: false,
        user: staff,
      }),
    ).rejects.toThrow()
    const updated = await payload.update({
      collection: 'notify-requests',
      id: row.id,
      data: { status: 'notified', email: 'changed@example.com', consentVersion: 'changed' },
      overrideAccess: false,
      user: staff,
    })
    expect(updated).toMatchObject({
      status: 'notified',
      email: 'test-one@example.com',
      consentVersion,
    })
    await payload.delete({ collection: 'users', id: staff.id, overrideAccess: true })
  })
})

describe('retention', () => {
  it('deletes requests older than a year and those already notified', async () => {
    const make = async (email: string, status: 'waiting' | 'notified', createdAt: string) =>
      (
        await payload.create({
          collection: 'notify-requests',
          data: {
            email,
            program,
            targetKey: `program:${program}`,
            consentAt: createdAt,
            consentVersion,
            status,
            createdAt,
          },
          overrideAccess: true,
        })
      ).id
    const old = new Date(new Date(retentionCutoff()).getTime() - 86_400_000).toISOString()
    const expired = await make('test-old@example.com', 'waiting', old)
    const notified = await make('test-notified@example.com', 'notified', new Date().toISOString())
    const waiting = await make('test-waiting@example.com', 'waiting', new Date().toISOString())

    const run = deleteExpiredInquiries.handler as (args: unknown) => Promise<unknown>
    await run({ input: {}, req: { payload } })

    const left = (await rows()).map((row) => row.id)
    expect(left).toContain(waiting)
    expect(left).not.toContain(expired)
    expect(left).not.toContain(notified)
  })
})
