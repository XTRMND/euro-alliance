import { readFile } from 'node:fs/promises'
import path from 'node:path'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { uploadDirs } from '@/lib/media/storage'
import { resolveNavigation } from '@/lib/nav-links'
import { routes } from '@/lib/routes'
import { searchRecords } from '@/lib/search-match'
import { findSearchRecords, getSearchRecords } from '@/lib/search-records'
import type { Media } from '@/payload-types'
import { seed } from '@/seed'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
  await seed(payload)
})

afterAll(() => payload.destroy())

describe('seed', () => {
  it('fills in the company facts', async () => {
    const site = await payload.findGlobal({ slug: 'site', locale: 'bg' })

    expect(site.legalName).toBe('ЕВРО-АЛИАНС ООД')
    expect(site.companyId).toBe('115302753')
    expect(site.licence?.number).toBe('200312088')
    expect(site.bank?.iban).toBe('BG58 IORT 8129 1003 0255 00')
  })

  it('creates the three offices, published', async () => {
    const { docs } = await payload.find({ collection: 'offices', sort: 'id', locale: 'bg' })

    expect(docs.map((o) => [o.role, o.emails?.[0]?.email, o._status])).toEqual([
      ['courses', 'office@euro-alliance.net', 'published'],
      ['translations-plovdiv', 'prevod@euro-alliance.net', 'published'],
      ['translations-sofia', 'trans@euro-alliance.net', 'published'],
    ])
  })

  it('stores the EU logo strip byte for byte, without tints, for the project’s card', async () => {
    const { docs } = await payload.find({
      collection: 'media',
      where: { filename: { equals: 'eu-pkip-logo-strip.jpg' } },
      depth: 1,
    })
    const logos = docs[0]!

    expect(logos.kind).toBe('logo')
    const stored = await readFile(path.join(uploadDirs.media, logos.filename!))
    const original = await readFile('public/logos/eu-pkip-logo-strip.jpg')
    expect(stored.equals(original)).toBe(true)
    expect(logos.tints?.docs ?? []).toEqual([])
  })

  it('seeds the footer’s text under the logo, and no EU funding notice', async () => {
    const nav = await payload.findGlobal({ slug: 'navigation', locale: 'bg', depth: 0 })
    expect(nav.footerNote).toBe(
      'Лицензиран център за професионално обучение, лиценз № 200312088 от 15.11.2003',
    )
    expect(nav.funding?.statement ?? null).toBeNull()
    expect(nav.funding?.logos ?? null).toBeNull()
  })

  it('seeds the navigation with picked links: programmes and fixed pages', async () => {
    const nav = await payload.findGlobal({ slug: 'navigation', locale: 'bg', depth: 0 })
    const group = nav.header?.left?.find((link) => link.label === 'Професионално обучение')
    // A group of four programmes (the computer courses since v0.54.0), with no target of its own.
    expect(group?.children?.map((link) => link.type)).toEqual([
      'program',
      'program',
      'program',
      'program',
    ])
    expect(group?.children?.at(-1)?.label).toBe('Компютърни курсове')
    const footer = (nav.footer ?? []).flatMap((column) => column.links ?? [])
    const stored = (label: string) => footer.find((link) => link.label === label)
    // A site map since v0.92.0: pages and programmes, nothing typed by hand, no spot on a page.
    expect(stored('Изпити и сертификати')).toMatchObject({ type: 'page', page: 'certificates' })
    expect(stored('Преводи и легализация')).toMatchObject({ type: 'program' })
    expect(stored('Компютърни курсове')).toMatchObject({ type: 'program' })
    expect(footer.filter((link) => link.type === 'custom')).toHaveLength(0)
    expect(footer.filter((link) => link.anchor)).toHaveLength(0)

    // As the site reads it: every link has its address, as before the links were picked.
    const site = resolveNavigation(
      await payload.findGlobal({
        slug: 'navigation',
        locale: 'bg',
        depth: 1,
        overrideAccess: false,
      }),
    )
    expect(site.header.left.map((item) => item.href ?? item.children.map((c) => c.href))).toEqual([
      '/courses',
      [
        '/professional-education/professions-and-specialty',
        '/professional-education/pedagogical-specialists',
        // The farmers' one overview is their profession's page (Trello #62).
        '/professional-education/professions-and-specialty/agroekologia-i-rastitelna-zashtita',
        '/computer-education',
      ],
      '/translations',
    ])
    expect(site.footer.flatMap((column) => column.links.map((link) => link.href))).toEqual([
      '/courses',
      '/courses?kategoria=izpiti-i-sertifikati',
      '/vouchers',
      '/professional-education/professions-and-specialty',
      '/professional-education/pedagogical-specialists',
      '/professional-education/professions-and-specialty/agroekologia-i-rastitelna-zashtita',
      '/computer-education',
      '/translations',
      '/contact-us?tema=prevodi',
      '/about-us',
      '/about-us/projects',
      '/news',
      '/contact-us',
    ])
  })

  it('leaves out a link to a programme that isn’t published', async () => {
    const { docs } = await payload.find({
      collection: 'programs',
      where: { type: { equals: 'vouchers' } },
      depth: 0,
    })
    const read = async () =>
      resolveNavigation(
        await payload.findGlobal({
          slug: 'navigation',
          locale: 'bg',
          depth: 1,
          overrideAccess: false,
        }),
      ).footer.flatMap((column) => column.links.map((link) => link.label))
    expect(await read()).toContain('Курсове с ваучер')
    await payload.update({ collection: 'programs', id: docs[0].id, data: { _status: 'draft' } })
    expect(await read()).not.toContain('Курсове с ваучер')
    await payload.update({ collection: 'programs', id: docs[0].id, data: { _status: 'published' } })
    expect(await read()).toContain('Курсове с ваучер')
  })

  it('seeds the homepage from Figma, with the classroom photo, Photo B and the tints', async () => {
    const home = await payload.findGlobal({ slug: 'home', locale: 'bg', depth: 2 })
    const photo = home.hero.photo as Media

    expect(home.hero.heading).toBe('Езиково и професионално обучение от 1999 г.')
    expect(home.hero.highlight).toBe('от 1999 г.')
    expect(photo.kind).toBe('photo')
    expect(photo.altReviewed).toBe(false)
    expect((home.hero.photoSecondary as Media | null)?.filename).toMatch(/^photo-b/)
    const { docs: tints } = await payload.find({
      collection: 'media-tints',
      where: { source: { equals: photo.id } },
    })
    expect(tints.map((tint) => tint.tint).sort()).toEqual([
      'about',
      'hero',
      'homeAbout',
      'homeNews',
      'news',
    ])
    expect(home.programs?.cards?.map((card) => card.destination)).toEqual([
      'languagesStudents',
      'languagesAdults',
      'certificates',
      'professions',
      'vouchers',
      'teachers',
      'farmers',
      'computerCourses',
    ])
  })

  it('seeds the partner logos byte for byte, with their names as alt text', async () => {
    const home = await payload.findGlobal({ slug: 'home', locale: 'bg', depth: 1 })
    const logos = home.partners?.logos ?? []

    expect(logos).toHaveLength(8)
    for (const { name, logo } of logos) {
      const media = logo as Media
      expect(media.kind).toBe('logo')
      expect(media.alt).toBe(name)
      const stored = await readFile(path.join(uploadDirs.media, media.filename!))
      const original = await readFile(path.join('src/seed/partners', media.filename!))
      expect(stored.equals(original)).toBe(true)
    }
  })

  it('seeds «Компютърно обучение» as the notebook, the voucher band and the sticker shelf', async () => {
    const { docs } = await payload.find({
      collection: 'programs',
      where: { type: { equals: 'computer' } },
      locale: 'bg',
    })
    const program = docs[0]!

    expect(program.hero.heading).toBe('Компютърно обучение за възрастни')
    expect(program.hero.highlight).toBe('за възрастни')
    expect(program.upcoming?.lead).toBe('Обучение с ваучери по програма на Агенция по заетостта.')
    const sections = program.sections ?? []
    expect(
      sections.map((section) => [section.blockType, 'layout' in section && section.layout]),
    ).toEqual([
      ['richText', 'notebook'],
      ['steps', 'window'],
      ['stickers', false],
    ])
    const band = sections[1]!
    expect(band.blockType === 'steps' && band.items?.length).toBe(5)
    expect(band.blockType === 'steps' && band.callout?.cta?.url).toBe(
      'https://www.az.government.bg/bg/',
    )
    const shelf = sections[2]!
    expect(shelf.blockType === 'stickers' && shelf.anchor).toBe('programi')
    // The old site's order, one sticker each.
    expect(shelf.blockType === 'stickers' && shelf.items?.map((item) => item.sticker)).toEqual([
      'hardware-and-networks',
      'word-processing',
      'spreadsheets',
      'presentations',
      'internet-and-email',
      'databases',
      'web-and-graphic-design',
      'specialised-software',
    ])
  })

  it('seeds «Педагогически специалисти» as the notebook, the plain band and the 29 programmes', async () => {
    const { docs } = await payload.find({
      collection: 'programs',
      where: { type: { equals: 'teachers' } },
      locale: 'bg',
    })
    const program = docs[0]!

    expect(program.hero.lead).toBe(
      'По одобрени от МОН програми за педагогически кадри с придобиване на кредити',
    )
    // The globe on the hero, the books on the notebook: one sticker, one meaning.
    expect(program.hero.sticker).toBe('teaching')
    const sections = program.sections ?? []
    expect(
      sections.map((section) => [section.blockType, 'layout' in section && section.layout]),
    ).toEqual([
      ['richText', 'notebook'],
      ['steps', 'board'],
      ['teacherProgrammes', false],
    ])
    const notebook = sections[0]!
    expect(notebook.blockType === 'richText' && notebook.sticker).toBe('teachers')
    const band = sections[1]!
    expect(band.blockType === 'steps' && band.items?.map((item) => item.title)).toEqual([
      'Обучения на място',
      'Изнесени обучения',
      'Безплатно обучение по ОП Наука и образование за интелигентен растеж',
    ])
    expect(band.blockType === 'steps' && band.lead).toBeFalsy()
    expect(band.blockType === 'steps' && band.callout?.cta?.destination).toBe('otherInquiry')
    const list = sections[2]!
    expect(list.blockType === 'teacherProgrammes' && list.anchor).toBe('programi')
    expect(list.blockType === 'teacherProgrammes' && list.lead).toBeFalsy()

    // The official order 01–29, with the old site's full titles.
    const programmes = await payload.find({
      collection: 'teacher-programmes',
      locale: 'bg',
      sort: '_order',
      limit: 100,
    })
    expect(programmes.docs.map((programme) => programme.number)).toEqual(
      Array.from({ length: 29 }, (_, i) => String(i + 1).padStart(2, '0')),
    )
    expect(programmes.docs[21]!.title).toBe(
      'Дигитално гражданство. Защита на личните данни и киберсигурност. Опасности за децата в мрежата. Детска престъпност, наказателна и административна отговорност на деца и родители.',
    )
  })

  it('never seeds courses or news', async () => {
    const count = async () => [
      (await payload.count({ collection: 'courses' })).totalDocs,
      (await payload.count({ collection: 'news' })).totalDocs,
    ]
    const before = await count()

    await seed(payload)

    expect(await count()).toEqual(before)
    // Figma's sample course cards are never seed data.
    const sample = await payload.count({
      collection: 'courses',
      where: { title: { equals: 'Английски език B2' } },
    })
    expect(sample.totalDocs).toBe(0)
  })

  it('never duplicates or overwrites', async () => {
    const { docs } = await payload.find({ collection: 'offices', sort: 'id', limit: 1 })
    await payload.update({ collection: 'offices', id: docs[0].id, data: { name: 'Edited' } })

    await seed(payload)

    const after = await payload.find({ collection: 'offices', sort: 'id' })
    expect(after.totalDocs).toBe(3)
    expect(after.docs[0].name).toBe('Edited')
    expect(
      (
        await payload.count({
          collection: 'media',
          where: { filename: { equals: 'hero-hands.jpg' } },
        })
      ).totalDocs,
    ).toBe(1)
  })

  it('replaces the hero’s old seeded photo, and leaves a photo the client chose', async () => {
    const file = await readFile('src/seed/home/hero-hands.jpg')
    const upload = (name: string) =>
      payload.create({
        collection: 'media',
        locale: 'bg',
        data: { alt: 'Test photo', kind: 'photo' },
        file: { data: file, mimetype: 'image/jpeg', name, size: file.length },
      })
    const current = await payload.findGlobal({ slug: 'home', locale: 'bg', depth: 0 })
    const hero = async () =>
      ((await payload.findGlobal({ slug: 'home', locale: 'bg', depth: 1 })).hero.photo as Media)
        .filename

    // As a database seeded before v0.25.0: the old file is the hero's photo and the sharing image.
    const old = await upload('classroom.jpg')
    await payload.updateGlobal({
      slug: 'home',
      locale: 'bg',
      data: { hero: { ...current.hero, photo: old.id } },
    })
    await payload.updateGlobal({ slug: 'site', data: { seoImage: old.id } })
    await seed(payload)
    expect(await hero()).toBe('hero-hands.jpg')
    const site = await payload.findGlobal({ slug: 'site', depth: 1 })
    expect((site.seoImage as Media).filename).toBe('hero-hands.jpg')

    // The soft copy of v0.25.0 is replaced too.
    const soft = await upload('hero-classroom.jpg')
    await payload.updateGlobal({
      slug: 'home',
      locale: 'bg',
      data: { hero: { ...current.hero, photo: soft.id } },
    })
    await seed(payload)
    expect(await hero()).toBe('hero-hands.jpg')

    // And the smiling pupils of v0.27.1 (Trello #26: no faces).
    const students = await upload('hero-students.jpg')
    await payload.updateGlobal({
      slug: 'home',
      locale: 'bg',
      data: { hero: { ...current.hero, photo: students.id } },
    })
    await seed(payload)
    expect(await hero()).toBe('hero-hands.jpg')

    const chosen = await upload('test-chosen.jpg')
    await payload.updateGlobal({
      slug: 'home',
      locale: 'bg',
      data: { hero: { ...current.hero, photo: chosen.id } },
    })
    await seed(payload)
    expect(await hero()).toBe('test-chosen.jpg')
  })

  it('searches the published content directly: pages, a typo, never a draft', async () => {
    const records = await findSearchRecords(payload)
    const urls = (query: string) => searchRecords(records, query).map((hit) => hit.url)
    expect(urls('бисквитки')).toContain(routes.cookies())
    expect(urls('англйски')).toContain(routes.languageProgram('english', 'adults'))
    expect(urls('xyzzy')).toEqual([])

    const draft = await payload.create({
      collection: 'news',
      locale: 'bg',
      data: { title: 'Тест чернова xyzzy', date: '2099-01-01T12:00:00.000Z', _status: 'draft' },
    })
    // A change drops the kept records; the draft still isn't found.
    const fresh = await getSearchRecords(payload)
    expect(searchRecords(fresh, 'xyzzy')).toEqual([])
    await payload.update({
      collection: 'news',
      id: draft.id,
      locale: 'bg',
      data: { slug: 'test-xyzzy', _status: 'published' },
    })
    const found = searchRecords(await getSearchRecords(payload), 'xyzzy')
    expect(found.map((hit) => [hit.type, hit.url])).toEqual([
      ['news', routes.newsArticle('test-xyzzy')],
    ])
    await payload.delete({ collection: 'news', id: draft.id })
    expect(searchRecords(await getSearchRecords(payload), 'xyzzy')).toEqual([])
  })
})
