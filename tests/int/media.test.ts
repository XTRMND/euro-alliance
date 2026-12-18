import { readFile } from 'node:fs/promises'
import path from 'node:path'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sharedFileMessage } from '@/hooks/shared-media'
import { uploadDirs } from '@/lib/media/storage'
import { tintNames } from '@/lib/media/tints'
import { mediaUsage, placeName } from '@/lib/media/usage'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(() => payload.destroy())

async function image(width: number, height: number, format: 'jpeg' | 'png') {
  const data = await sharp({ create: { width, height, channels: 3, background: '#7a8899' } })
    .toFormat(format)
    .toBuffer()
  return { data, mimetype: `image/${format}`, name: `test-${width}.${format}`, size: data.length }
}

const tintsOf = async (source: number) =>
  (await payload.find({ collection: 'media-tints', where: { source: { equals: source } } })).docs

describe('media', () => {
  it('requires alt text', async () => {
    await expect(
      payload.create({
        collection: 'media',
        data: { kind: 'photo' } as never,
        file: await image(40, 30, 'jpeg'),
      }),
    ).rejects.toThrow()
  })

  // Security audit, Lows: a PDF here is checked as one in «Файлове», and SVG isn't taken.
  it('refuses a PDF that runs something, and an SVG', async () => {
    const pdf = (extra: string) =>
      Buffer.from(
        [
          '%PDF-1.4',
          `1 0 obj<</Type/Catalog/Pages 2 0 R${extra}>>endobj`,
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
      )
    const upload = (name: string, mimetype: string, data: Buffer) =>
      payload.create({
        collection: 'media',
        data: { alt: 'Test document A', kind: 'scan' } as never,
        file: { name, mimetype, data, size: data.length },
      })
    await expect(
      upload('a.pdf', 'application/pdf', pdf('/OpenAction<</S/JavaScript/JS(app.alert(1))>>')),
    ).rejects.toThrow(/скрипт/)
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>x</script></svg>')
    await expect(upload('a.svg', 'image/svg+xml', svg)).rejects.toThrow()
    const plain = await upload('b.pdf', 'application/pdf', pdf(''))
    expect(plain.mimeType).toBe('application/pdf')
    await payload.delete({ collection: 'media', id: plain.id })
  })

  it('stores four tints for every photo', async () => {
    const photo = await payload.create({
      collection: 'media',
      data: { alt: 'Test photo', kind: 'photo' },
      file: await image(3000, 2000, 'jpeg'),
    })

    const tints = await tintsOf(photo.id)

    expect(tints.map((t) => t.tint).sort()).toEqual([...tintNames].sort())
    for (const tint of tints) {
      expect([tint.mimeType, tint.width, tint.height]).toEqual(['image/jpeg', 2880, 1920])
      expect(tint.url).toMatch(/^\/api\/media-tints\/file\//)
    }
  })

  it('keeps logos byte for byte, without tints', async () => {
    const file = await image(200, 80, 'png')
    const logo = await payload.create({
      collection: 'media',
      data: { alt: 'Test logo', kind: 'logo' },
      file,
    })

    const stored = await readFile(path.join(uploadDirs.media, logo.filename!))

    expect(stored.equals(file.data)).toBe(true)
    expect(await tintsOf(logo.id)).toEqual([])
  })

  it('drops the tints when a photo becomes another kind, and adds them back', async () => {
    const media = await payload.create({
      collection: 'media',
      data: { alt: 'Test scan', kind: 'photo' },
      file: await image(60, 40, 'jpeg'),
    })

    await payload.update({ collection: 'media', id: media.id, data: { kind: 'scan' } })
    expect(await tintsOf(media.id)).toEqual([])

    await payload.update({ collection: 'media', id: media.id, data: { kind: 'photo' } })
    expect(await tintsOf(media.id)).toHaveLength(tintNames.length)
  })

  it('deletes the tints with the photo', async () => {
    const photo = await payload.create({
      collection: 'media',
      data: { alt: 'Test photo', kind: 'photo' },
      file: await image(60, 40, 'jpeg'),
    })

    await payload.delete({ collection: 'media', id: photo.id })

    expect(await tintsOf(photo.id)).toEqual([])
  })
})

describe('a file used in more than one place (v0.88.0)', () => {
  it('keeps its file, names the places, and still takes a new alt text', async () => {
    const logo = await payload.create({
      collection: 'media',
      data: { alt: 'Test strip', kind: 'logo' },
      file: await image(200, 40, 'png'),
    })
    const one = await payload.create({
      collection: 'funded-projects',
      data: { title: 'Test project A', logoStrip: logo.id },
      draft: true,
    })
    expect((await mediaUsage(payload, logo.id)).map(placeName)).toEqual(['Проект «Test project A»'])

    // In one place, a new file goes in.
    const replaced = await payload.update({
      collection: 'media',
      id: logo.id,
      data: {},
      file: await image(210, 40, 'png'),
    })
    expect(replaced.width).toBe(210)

    // A second project with the same record, as a duplicate has it.
    const two = await payload.create({
      collection: 'funded-projects',
      data: { title: 'Test project B', logoStrip: logo.id },
      draft: true,
    })
    const uses = await mediaUsage(payload, logo.id)
    expect(uses.map(placeName)).toEqual(['Проект «Test project A»', 'Проект «Test project B»'])
    expect(uses.map((use) => use.href)).toEqual([
      `/admin/collections/funded-projects/${one.id}`,
      `/admin/collections/funded-projects/${two.id}`,
    ])

    await expect(
      payload.update({
        collection: 'media',
        id: logo.id,
        data: {},
        file: await image(220, 40, 'png'),
      }),
    ).rejects.toThrow(sharedFileMessage(uses.map(placeName)))
    const kept = await payload.findByID({ collection: 'media', id: logo.id })
    expect([kept.width, kept.filename]).toEqual([210, replaced.filename])
    expect((await readFile(path.join(uploadDirs.media, kept.filename!))).length).toBeGreaterThan(0)

    // The text describes the same picture: it changes everywhere, as it should.
    const renamed = await payload.update({
      collection: 'media',
      id: logo.id,
      data: { alt: 'Test strip, renamed' },
    })
    expect(renamed.alt).toBe('Test strip, renamed')

    // Back to one place: an old version of project B doesn't count, and the file may change.
    await payload.update({ collection: 'funded-projects', id: two.id, data: { logoStrip: null } })
    expect((await mediaUsage(payload, logo.id)).map(placeName)).toEqual(['Проект «Test project A»'])
    const again = await payload.update({
      collection: 'media',
      id: logo.id,
      data: {},
      file: await image(230, 40, 'png'),
    })
    expect(again.width).toBe(230)
  })
})
