import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { submitInquiry } from '@/lib/inquiry-submit'
import { confirmationsPerDay, confirmationsUsed } from '@/jobs/inquiry-emails'
import { deleteExpiredInquiries, orphanFiles, retentionCutoff } from '@/jobs/retention'
import { seed } from '@/seed'
import { docx, docxType, oldOffice } from '../zip'

// The contact wizard's server side against a real database: routing, private files, spam and
// retention (PR 11's done-when). Visitors here are obviously fake.

let payload: Payload
const started = Date.now() - 60_000
const visitor = {
  name: 'Тестов посетител',
  email: 'test@example.com',
  privacyAck: true,
  startedAt: started,
}
// The smallest PDF Payload accepts as one.
const pdf = {
  name: 'test.pdf',
  type: 'application/pdf',
  data: Buffer.from(
    [
      '%PDF-1.4',
      '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
      '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
      '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 10 10]>>endobj',
      'xref',
      '0 1',
      '0000000000 65535 f ',
      'trailer<</Root 1 0 R>>',
      'startxref',
      '0',
      '%%EOF',
    ].join('\n'),
  ),
}

beforeAll(async () => {
  payload = await getPayload({ config })
  await seed(payload)
})

afterAll(async () => {
  await payload.delete({
    collection: 'inquiries',
    where: { id: { exists: true } },
    overrideAccess: true,
  })
  await payload.destroy()
})

describe('submitting an inquiry', () => {
  it.each([
    ['course', undefined, 'office@euro-alliance.net'],
    ['translation', 'plovdiv', 'prevod@euro-alliance.net'],
    ['translation', 'sofia', 'trans@euro-alliance.net'],
    ['corporate', undefined, 'office@euro-alliance.net'],
  ])('routes %s (%s) to %s', async (topic, office, inbox) => {
    const result = await submitInquiry(payload, { ...visitor, topic, office }, [])
    expect(result.ok).toBe(true)
    const inquiry = await payload.findByID({
      collection: 'inquiries',
      id: (result as { id: number }).id,
      overrideAccess: true,
    })
    expect([inquiry.routedTo, inquiry.emailStatus, inquiry.status]).toEqual([
      inbox,
      'pending',
      'new',
    ])
  })

  it('stores the day a translation is needed by, and only a real day from today on', async () => {
    const translation = { ...visitor, topic: 'translation', office: 'plovdiv' }
    const now = Date.parse('2026-11-19T08:00:00.000Z')
    const wizard = { startedAt: now - 60_000 }

    const stored = await submitInquiry(
      payload,
      { ...translation, ...wizard, neededBy: '2026-11-21' },
      [],
      now,
    )
    const inquiry = await payload.findByID({
      collection: 'inquiries',
      id: (stored as { id: number }).id,
      overrideAccess: true,
    })
    expect(inquiry.neededBy).toBe('2026-11-21T12:00:00.000Z')

    // The past, a day that doesn't exist, more than a year on (v0.87.0), not a day.
    for (const neededBy of ['2026-11-18', '2026-02-30', '2027-11-20', 'soon']) {
      expect(
        await submitInquiry(payload, { ...translation, ...wizard, neededBy }, [], now),
      ).toEqual({ ok: false, errors: { neededBy: 'date' } })
    }

    // Optional, and only a translation has one.
    expect((await submitInquiry(payload, { ...translation, ...wizard }, [], now)).ok).toBe(true)
    const course = await submitInquiry(
      payload,
      { ...visitor, ...wizard, topic: 'course', neededBy: '2026-11-21' },
      [],
      now,
    )
    const other = await payload.findByID({
      collection: 'inquiries',
      id: (course as { id: number }).id,
      overrideAccess: true,
    })
    expect(other.neededBy ?? null).toBeNull()
  })

  it('stores the profession a visitor chose in «Курс», and only a published one', async () => {
    const { docs } = await payload.find({ collection: 'professions', depth: 0, limit: 1 })
    const profession = docs[0]
    expect(profession, 'the base seed’s professions').toBeDefined()
    const stored = await submitInquiry(
      payload,
      { ...visitor, topic: 'course', profession: profession.slug ?? '' },
      [],
    )
    const inquiry = await payload.findByID({
      collection: 'inquiries',
      id: (stored as { id: number }).id,
      depth: 0,
      overrideAccess: true,
    })
    expect(inquiry.profession).toBe(profession.id)

    // An address that names no profession stores none.
    const unknown = await submitInquiry(
      payload,
      { ...visitor, topic: 'course', profession: 'test-no-such-profession' },
      [],
    )
    const without = await payload.findByID({
      collection: 'inquiries',
      id: (unknown as { id: number }).id,
      depth: 0,
      overrideAccess: true,
    })
    expect(without.profession ?? null).toBeNull()
  })

  it('sends one address at most three confirmations a day (M3)', async () => {
    const email = 'test-confirmations@example.bg'
    for (let i = 0; i < confirmationsPerDay; i++) {
      expect((await submitInquiry(payload, { ...visitor, topic: 'course', email }, [])).ok).toBe(
        true,
      )
      expect(await confirmationsUsed(payload, email)).toBe(false)
    }
    await submitInquiry(payload, { ...visitor, topic: 'course', email }, [])
    expect(await confirmationsUsed(payload, email)).toBe(true)
    // A day later the count starts again.
    expect(await confirmationsUsed(payload, email, new Date(Date.now() + 86_400_000 + 1000))).toBe(
      false,
    )
  })

  it('refuses an address that would add recipients to a mailto: link', async () => {
    const result = await submitInquiry(
      payload,
      { ...visitor, topic: 'course', email: 'a?bcc=x@example.com' },
      [],
    )
    expect(result).toEqual({ ok: false, errors: { email: 'email' } })
  })

  // Security audit M4 (17.12.2026): nothing a visitor sent stays without its inquiry.
  it('reads only the shapes the wizard sends', async () => {
    const result = await submitInquiry(
      payload,
      { ...visitor, topic: 'course', answers: 'not a list', phone: 42, extra: { $where: 1 } },
      [],
    )
    expect(result.ok).toBe(true)
    const stored = await payload.findByID({
      collection: 'inquiries',
      id: (result as { id: number }).id,
      overrideAccess: true,
    })
    expect(stored.answers ?? []).toEqual([])
    expect(stored.phone ?? null).toBeNull()
    // Not an object: no start time, so it reads as a bot's; nothing is stored.
    expect(await submitInquiry(payload, ['not', 'an', 'object'], [])).toEqual({
      ok: true,
      id: null,
    })
  })

  it('takes the stored files out again when the inquiry can’t be written', async () => {
    const count = async () =>
      (await payload.count({ collection: 'inquiry-files', overrideAccess: true })).totalDocs
    const before = await count()
    const create = payload.create.bind(payload)
    const spy = vi
      .spyOn(payload, 'create')
      .mockImplementation(((args: { collection: string }) =>
        args.collection === 'inquiries'
          ? Promise.reject(new Error('test: the database said no'))
          : create(args as never)) as never)
    try {
      await expect(
        submitInquiry(payload, { ...visitor, topic: 'translation', office: 'plovdiv' }, [pdf]),
      ).rejects.toThrow('test: the database said no')
    } finally {
      spy.mockRestore()
    }
    expect(await count()).toBe(before)
  })

  it('sweeps a visitor’s file no inquiry holds, a day after it was stored', async () => {
    const file = async (createdAt?: string) =>
      payload.create({
        collection: 'inquiry-files',
        data: { originalName: 'test.pdf', ...(createdAt ? { createdAt } : {}) },
        file: {
          ...pdf,
          mimetype: pdf.type,
          name: `test-${Math.random()}.pdf`,
          size: pdf.data.length,
        },
        overrideAccess: true,
      })
    const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000).toISOString()
    const orphan = await file(twoDaysAgo)
    const fresh = await file()
    const held = await file(twoDaysAgo)
    await payload.create({
      collection: 'inquiries',
      data: {
        topic: 'translation',
        office: 'plovdiv',
        name: 'Тестов посетител',
        email: 'test@example.com',
        privacyAck: true,
        files: [held.id],
        status: 'new',
        emailStatus: 'sent',
      },
      overrideAccess: true,
    })
    const found = await orphanFiles(payload, new Date())
    expect(found).toContain(orphan.id)
    expect(found).not.toContain(fresh.id)
    expect(found).not.toContain(held.id)
    await payload.delete({
      collection: 'inquiry-files',
      where: { id: { in: [orphan.id, fresh.id] } },
      overrideAccess: true,
    })
  })

  it('names the missing and invalid fields', async () => {
    const result = await submitInquiry(
      payload,
      { topic: 'translation', email: 'not-an-email', phone: 'call me', startedAt: started },
      [],
    )
    expect(result).toEqual({
      ok: false,
      errors: {
        office: 'required',
        name: 'required',
        email: 'email',
        phone: 'phone',
        privacyAck: 'privacy',
      },
    })
  })

  it('refuses a file whose content is not what its type says', async () => {
    const fake = { name: 'x.pdf', type: 'application/pdf', data: Buffer.from('<html>') }
    const result = await submitInquiry(
      payload,
      { ...visitor, topic: 'translation', office: 'sofia' },
      [fake],
    )
    expect(result).toEqual({ ok: false, errors: { files: 'fileType' } })
  })

  it('refuses a document with macros and an image too large to decode, and stores nothing', async () => {
    const before = (await payload.count({ collection: 'inquiry-files', overrideAccess: true }))
      .totalDocs
    const send = (file: { name: string; type: string; data: Buffer }) =>
      submitInquiry(payload, { ...visitor, topic: 'translation', office: 'sofia' }, [pdf, file])

    const macros = docx([{ name: 'word/vbaProject.bin', data: 'x' }])
    expect(await send({ name: 'dogovor.docx', type: docxType, data: macros })).toEqual({
      ok: false,
      errors: { files: 'fileUnsafe' },
    })

    // A PNG header that claims 30 000 × 30 000 pixels.
    const header = Buffer.alloc(33)
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header)
    header.writeUInt32BE(13, 8)
    header.write('IHDR', 12)
    header.writeUInt32BE(30_000, 16)
    header.writeUInt32BE(30_000, 20)
    header.set([8, 6, 0, 0, 0], 24)
    expect(await send({ name: 'bomb.png', type: 'image/png', data: header })).toEqual({
      ok: false,
      errors: { files: 'fileType' },
    })

    expect(
      (await payload.count({ collection: 'inquiry-files', overrideAccess: true })).totalDocs,
    ).toBe(before)
  })

  it('tells the visitor when Payload refuses a file, and keeps none of the others', async () => {
    const before = (await payload.count({ collection: 'inquiry-files', overrideAccess: true }))
      .totalDocs
    // It starts and ends as a PDF, which is as far as our own look goes.
    const broken = { name: 'x.pdf', type: 'application/pdf', data: Buffer.from('%PDF-1.4\n%%EOF') }
    const result = await submitInquiry(
      payload,
      { ...visitor, topic: 'translation', office: 'sofia' },
      [pdf, broken],
    )
    expect(result).toEqual({ ok: false, errors: { files: 'fileType' } })
    expect(
      (await payload.count({ collection: 'inquiry-files', overrideAccess: true })).totalDocs,
    ).toBe(before)
  })

  // Payload reads an old Word file's type as `application/x-cfb` (any Compound File); our own
  // check is what tells a Word file from the rest (security audit, side note).
  it('stores an old Word file, in an inquiry and in «Файлове»', async () => {
    const doc = { name: 'molba.doc', type: 'application/msword', data: oldOffice('WordDocument') }
    const result = await submitInquiry(
      payload,
      { ...visitor, topic: 'translation', office: 'plovdiv' },
      [doc],
    )
    expect(result).toMatchObject({ ok: true })
    const file = await payload.create({
      collection: 'files',
      data: { title: 'Test file A' },
      file: {
        name: 'molba.doc',
        mimetype: 'application/msword',
        data: doc.data,
        size: doc.data.length,
      },
      overrideAccess: true,
    })
    expect(file.mimeType).toBe('application/msword')
    expect(file.filename).toMatch(/\.doc$/)
    await payload.delete({ collection: 'files', id: file.id, overrideAccess: true })
    // An Excel file is a Compound File too, and still not a Word file.
    const xls = { ...doc, data: oldOffice('Workbook') }
    expect(
      await submitInquiry(payload, { ...visitor, topic: 'translation', office: 'plovdiv' }, [xls]),
    ).toEqual({ ok: false, errors: { files: 'fileType' } })
  })

  it('stores a file under a random name and keeps the visitor’s name as text', async () => {
    const result = await submitInquiry(
      payload,
      { ...visitor, topic: 'translation', office: 'plovdiv' },
      [{ ...pdf, name: '../../dogovor.html.pdf' }],
    )
    const inquiry = await payload.findByID({
      collection: 'inquiries',
      id: (result as { id: number }).id,
      depth: 1,
      overrideAccess: true,
    })
    const [file] = inquiry.files as { filename: string; originalName: string }[]
    expect(file!.filename).toMatch(/^[0-9a-f-]{36}\.pdf$/)
    expect(file!.originalName).toBe('dogovor.html.pdf')
  })

  it('stores what the visitor typed without invisible characters, in any script', async () => {
    const result = await submitInquiry(
      payload,
      {
        ...visitor,
        topic: 'course',
        name: 'Тестов\u200B посетител \u202Eمرحبا',
        phone: '+359\u00A0886\t601 108',
        message: 'Ред\r\nвтори ред\uFEFF',
        answers: [{ question: 'Въпрос\nс нов ред', answer: 'Отговор\u2066' }],
      },
      [],
    )
    expect(result.ok).toBe(true)
    const inquiry = await payload.findByID({
      collection: 'inquiries',
      id: (result as { id: number }).id,
      overrideAccess: true,
    })
    expect([inquiry.name, inquiry.phone, inquiry.message]).toEqual([
      'Тестов посетител مرحبا',
      '+359 886 601 108',
      'Ред\nвтори ред',
    ])
    expect(inquiry.answers?.[0]).toMatchObject({ question: 'Въпрос с нов ред', answer: 'Отговор' })
  })

  it('stores nothing for a bot, and answers as if it had', async () => {
    const before = (await payload.count({ collection: 'inquiries', overrideAccess: true }))
      .totalDocs
    const filled = await submitInquiry(payload, { ...visitor, topic: 'course', website: 'x' }, [])
    const fast = await submitInquiry(
      payload,
      { ...visitor, topic: 'course', startedAt: Date.now() },
      [],
    )
    expect([filled, fast]).toEqual([
      { ok: true, id: null },
      { ok: true, id: null },
    ])
    expect((await payload.count({ collection: 'inquiries', overrideAccess: true })).totalDocs).toBe(
      before,
    )
  })

  it('keeps the uploaded files away from anyone not logged in', async () => {
    const result = await submitInquiry(
      payload,
      { ...visitor, topic: 'translation', office: 'plovdiv' },
      [pdf],
    )
    const inquiry = await payload.findByID({
      collection: 'inquiries',
      id: (result as { id: number }).id,
      depth: 0,
      overrideAccess: true,
    })
    expect(inquiry.files).toHaveLength(1)

    await expect(
      payload.find({ collection: 'inquiry-files', overrideAccess: false }),
    ).rejects.toThrow()
    await expect(payload.find({ collection: 'inquiries', overrideAccess: false })).rejects.toThrow()
  })
})

describe('deleting an inquiry', () => {
  // The user, 09.12.2026: administrators can delete an inquiry from the admin.
  it('is the administrators’, and takes the visitor’s files with it', async () => {
    const result = await submitInquiry(
      payload,
      { ...visitor, topic: 'translation', office: 'plovdiv' },
      [pdf],
    )
    const id = (result as { id: number }).id
    const inquiry = await payload.findByID({
      collection: 'inquiries',
      id,
      depth: 0,
      overrideAccess: true,
    })
    const [file] = inquiry.files as number[]
    expect(file).toBeTypeOf('number')

    // An editor can read and update inquiries, not delete them.
    await expect(
      payload.delete({
        collection: 'inquiries',
        id,
        overrideAccess: false,
        user: { id: 0, role: 'editor', collection: 'users' } as never,
      }),
    ).rejects.toThrow()
    expect(
      (await payload.count({ collection: 'inquiries', where: { id: { equals: id } } })).totalDocs,
    ).toBe(1)

    await payload.delete({
      collection: 'inquiries',
      id,
      overrideAccess: false,
      user: { id: 0, role: 'admin', collection: 'users' } as never,
    })
    expect(
      (await payload.count({ collection: 'inquiries', where: { id: { equals: id } } })).totalDocs,
    ).toBe(0)
    expect(
      (
        await payload.count({
          collection: 'inquiry-files',
          where: { id: { equals: file } },
          overrideAccess: true,
        })
      ).totalDocs,
    ).toBe(0)
  })
})

describe('retention', () => {
  it('deletes inquiries older than a year unless they led to a contract', async () => {
    const make = async (state: 'new' | 'contract', createdAt: string) =>
      (
        await payload.create({
          collection: 'inquiries',
          data: {
            name: 'Тест',
            email: 'test@example.com',
            privacyAck: true,
            // «Довело до договор» is a checkbox beside the status.
            status: state === 'contract' ? 'closed' : 'new',
            contract: state === 'contract',
            createdAt,
          },
          overrideAccess: true,
        })
      ).id
    const old = new Date(new Date(retentionCutoff()).getTime() - 86_400_000).toISOString()
    const expired = await make('new', old)
    const contract = await make('contract', old)
    const recent = await make('new', new Date().toISOString())

    const run = deleteExpiredInquiries.handler as (args: unknown) => Promise<unknown>
    await run({
      input: {},
      req: { payload },
    })

    const left = (
      await payload.find({
        collection: 'inquiries',
        where: { id: { in: [expired, contract, recent] } },
        overrideAccess: true,
      })
    ).docs.map((inquiry) => inquiry.id)
    expect(left.sort()).toEqual([contract, recent].sort())
  })
})
