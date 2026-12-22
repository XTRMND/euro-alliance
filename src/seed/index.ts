import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Payload } from 'payload'
import type { Media, Office } from '@/payload-types'
import { defaultRouting } from '@/lib/inquiries'
import { about, aboutDocuments, aboutPhotos, pkipProject } from './about'
import { professionPages } from './professions'
import {
  company,
  contact,
  fundingLogo,
  home,
  homePhoto,
  homePhotoSecondary,
  replacedHomePhotos,
  navigation,
  offices,
  partners,
} from './data'
import { linkFromHref } from '@/lib/nav-links'
import { standardsTileNames } from '@/lib/about'
import { noteSkipped } from './tally'
import { legalBody, legalPages } from './legal'
import {
  bulgarianCertificates,
  bulgarianPrograms,
  bulgarianSystems,
  certificates,
  englishPrograms,
  farmersLogoStrip,
  farmersProject,
  professions,
  singlePrograms,
  systemsBlock,
  teacherProgrammes,
  textbookSystems,
} from './programs'
import { levelTestFor } from './level-tests'

function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return true
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') {
    return Object.entries(value).every(([key, v]) => key === 'id' || isEmpty(v))
  }
  return false
}

/**
 * Fills in what's missing and never overwrites, so it's safe on every start: the client's edits
 * always win. Runs from onInit in production and from `pnpm seed` in development.
 */
export async function seed(payload: Payload) {
  const site = await payload.findGlobal({ slug: 'site', locale: 'bg', depth: 0 })
  const missing = Object.fromEntries(
    Object.entries(company).filter(([key]) => isEmpty(site[key as keyof typeof site])),
  )
  if (Object.keys(missing).length > 0) {
    await payload.updateGlobal({ slug: 'site', locale: 'bg', data: missing })
    payload.logger.info(`Seeded company facts: ${Object.keys(missing).join(', ')}.`)
  } else noteSkipped(payload, 'global:site')

  await seedHome(payload)
  await seedShareImage(payload)

  await seedContact(payload)
  await seedPrograms(payload)
  await seedAbout(payload)
  await seedProjectsPage(payload)
  await seedAboutFeatures(payload)
  await seedLegal(payload)

  const routing = await payload.findGlobal({ slug: 'inquiry-routing', depth: 0 })
  if (isEmpty(routing.rules)) {
    await payload.updateGlobal({ slug: 'inquiry-routing', data: { rules: defaultRouting } })
    payload.logger.info('Seeded the inquiry routing.')
  } else noteSkipped(payload, 'global:inquiry-routing')

  const nav = await payload.findGlobal({ slug: 'navigation', locale: 'bg', depth: 0 })
  if (isEmpty(nav.header) && isEmpty(nav.footer)) {
    await payload.updateGlobal({
      slug: 'navigation',
      locale: 'bg',
      data: (await pickedNavigation(payload)) as never,
    })
    payload.logger.info('Seeded the navigation.')
  } else noteSkipped(payload, 'global:navigation')

  for (const office of offices) {
    // A plain copy: the seed's data is read-only.
    const hours = JSON.parse(JSON.stringify(office.hours)) as NonNullable<Office['hours']>
    const { docs } = await payload.find({
      collection: 'offices',
      where: { role: { equals: office.role } },
      depth: 0,
      limit: 1,
    })
    if (docs.length === 0) {
      await payload.create({
        collection: 'offices',
        locale: 'bg',
        data: {
          ...office,
          phones: [...office.phones],
          emails: [...office.emails],
          hours,
          _status: 'published',
        },
      })
      payload.logger.info(`Seeded the office «${office.name}».`)
    } else if (!docs[0].hours?.regular?.length && !docs[0].hours?.seasonal?.rows?.length) {
      // An office from before working hours existed (v0.20.0): filled in, never overwritten.
      await payload.update({ collection: 'offices', id: docs[0].id, data: { hours } })
      payload.logger.info(`Seeded the working hours of «${office.name}».`)
    } else noteSkipped(payload, 'offices')
  }
}

/**
 * The seeded navigation with its links picked (src/lib/nav-links.ts): a programme page that
 * exists as its programme, the rest as a fixed page of the site, an outside address as it is.
 */
async function pickedNavigation(payload: Payload) {
  const find = { depth: 0, pagination: false, draft: true, locale: 'bg' } as const
  const [programs, courses] = await Promise.all([
    payload.find({ collection: 'programs', select: { type: true, language: true, audience: true }, ...find }),
    payload.find({ collection: 'courses', select: { slug: true }, ...find }),
  ])
  const known = { programs: programs.docs, courses: courses.docs }
  const pick = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(pick)
    if (!value || typeof value !== 'object') return value
    const { href, ...item } = Object.fromEntries(
      Object.entries(value).map(([key, field]) => [key, pick(field)]),
    ) as { href?: string }
    return href ? { ...item, ...linkFromHref(href, known) } : item
  }
  return pick(navigation)
}

/** Whether this upload is one of the hero's earlier seeded photos (`replacedHomePhotos`). */
async function isReplacedHomePhoto(payload: Payload, photo: unknown): Promise<boolean> {
  const id = typeof photo === 'object' && photo ? (photo as { id: number }).id : photo
  if (typeof id !== 'number') return false
  const media = await payload.findByID({ collection: 'media', id, depth: 0, disableErrors: true })
  return replacedHomePhotos.includes(media?.filename ?? '')
}

/**
 * The homepage copy from Figma, its classroom photo and the partner logos. Each part is filled in
 * only while it's empty, so the client's edits always win.
 */
async function seedHome(payload: Payload) {
  const current = await payload.findGlobal({ slug: 'home', locale: 'bg', depth: 0 })
  const data: Record<string, unknown> = {}

  if (isEmpty(current.hero?.heading)) {
    const photo = await uploadOnce(payload, { ...homePhoto, kind: 'photo', altReviewed: false })
    data.hero = { ...home.hero, photo: photo.id }
  } else if (await isReplacedHomePhoto(payload, current.hero?.photo)) {
    // An earlier seeded photo (the old logo's, or the smiling pupils'); one the client chose stays.
    const photo = await uploadOnce(payload, { ...homePhoto, kind: 'photo', altReviewed: false })
    data.hero = { ...current.hero, photo: photo.id }
  }
  // Photo B (57:317), added to a homepage seeded before it was; a photo the client chose stays.
  if (!current.hero?.photoSecondary) {
    const photo = await uploadOnce(payload, {
      ...homePhotoSecondary,
      kind: 'photo',
      altReviewed: false,
    })
    data.hero = { ...(data.hero ?? current.hero), photoSecondary: photo.id }
  }
  // The About island (323:5189), added to a homepage seeded before it was: Figma's copy and the
  // team photo the About page's hero shows (one upload for both).
  if (isEmpty(current.about?.heading)) {
    const photo = await uploadOnce(payload, aboutPhotos.hero)
    data.about = { ...home.about, photo: photo.id }
  }
  for (const key of ['upcoming', 'programs', 'translations', 'news'] as const) {
    if (isEmpty(current[key]?.title)) data[key] = home[key]
  }
  if (isEmpty(current.partners?.logos)) {
    const logos = []
    for (const partner of partners) {
      const media = await uploadOnce(payload, {
        file: `src/seed/partners/${partner.file}`,
        mimetype: 'image/png',
        alt: partner.name,
        kind: 'logo',
      })
      logos.push({ name: partner.name, logo: media.id })
    }
    data.partners = { title: current.partners?.title || home.partners.title, logos }
  }

  if (Object.keys(data).length === 0) return noteSkipped(payload, 'global:home')
  await payload.updateGlobal({ slug: 'home', locale: 'bg', data })
  payload.logger.info(`Seeded the homepage: ${Object.keys(data).join(', ')}.`)
}

/**
 * Textbook systems and certificates by name, then the English programs that use them and the
 * programs with one page each.
 */
async function seedPrograms(payload: Payload) {
  const systemIds = new Map<string, number>()
  for (const { levels, ...system } of [...textbookSystems, ...bulgarianSystems]) {
    const found = await payload.find({
      collection: 'textbook-systems',
      where: { name: { equals: system.name } },
      depth: 0,
      limit: 1,
      draft: true,
    })
    if (found.docs[0]) noteSkipped(payload, 'textbook-systems')
    const doc =
      found.docs[0] ??
      (await payload.create({
        collection: 'textbook-systems',
        locale: 'bg',
        data: { ...system, levels: levels.map((level) => ({ level })), _status: 'published' },
      }))
    systemIds.set(system.name, doc.id)
  }

  const certificateIds: number[] = []
  for (const certificate of certificates) {
    const found = await payload.find({
      collection: 'certificates',
      where: { code: { equals: certificate.code } },
      depth: 0,
      limit: 1,
      draft: true,
    })
    if (found.docs[0]) noteSkipped(payload, 'certificates')
    const doc =
      found.docs[0] ??
      (await payload.create({
        collection: 'certificates',
        locale: 'bg',
        data: { kind: 'international', ...certificate, _status: 'published' },
      }))
    certificateIds.push(doc.id)
  }

  for (const { systems, sections, ...program } of englishPrograms) {
    const { totalDocs } = await payload.count({
      collection: 'programs',
      where: {
        and: [
          { type: { equals: program.type } },
          { language: { equals: program.language } },
          { audience: { equals: program.audience } },
        ],
      },
    })
    if (totalDocs > 0) {
      noteSkipped(payload, 'programs')
      continue
    }
    await payload.create({
      collection: 'programs',
      locale: 'bg',
      data: {
        ...program,
        levelTest: levelTestFor(program.language, program.audience),
        sections: sections.map((section) =>
          section === 'systems'
            ? {
                ...systemsBlock(systems.map((name) => systemIds.get(name)!) as never),
                systems: systems.map((name) => systemIds.get(name)!),
              }
            : section.blockType === 'certificates'
              ? { ...section, certificates: certificateIds }
              : section,
        ),
        _status: 'published',
      } as never,
    })
    payload.logger.info(`Seeded the program «${program.title}».`)
  }

  // Bulgarian (the user, 02.11.2026): its two tabs from Figma, created, or put in place of a page
  // an earlier import made from the old site (it has an old address); the client's page stays.
  const certificateByCode = new Map<string, number>()
  for (const certificate of bulgarianCertificates) {
    const found = await payload.find({
      collection: 'certificates',
      where: { code: { equals: certificate.code } },
      depth: 0,
      limit: 1,
      draft: true,
    })
    if (found.docs[0]) noteSkipped(payload, 'certificates')
    const doc =
      found.docs[0] ??
      (await payload.create({
        collection: 'certificates',
        locale: 'bg',
        data: { ...certificate, _status: 'published' },
      }))
    certificateByCode.set(certificate.code, doc.id)
  }
  for (const { sections, ...program } of bulgarianPrograms) {
    const found = await payload.find({
      collection: 'programs',
      where: {
        and: [
          { type: { equals: 'language' } },
          { language: { equals: program.language } },
          { audience: { equals: program.audience } },
        ],
      },
      limit: 1,
      depth: 0,
      draft: true,
    })
    const existing = found.docs[0]
    if (existing && !existing.legacyUrl) {
      noteSkipped(payload, 'programs')
      continue
    }
    const data = {
      ...program,
      sections: sections.map((section) =>
        'systemNames' in section
          ? {
              blockType: section.blockType,
              heading: section.heading,
              lead: section.lead,
              columns: section.columns,
              systems: section.systemNames.map((name) => systemIds.get(name)!),
            }
          : 'certificateCodes' in section
            ? {
                blockType: section.blockType,
                heading: section.heading,
                lead: section.lead,
                certificates: section.certificateCodes.map((code) => certificateByCode.get(code)!),
              }
            : section,
      ),
      legacyUrl: null,
      _status: 'published',
    } as never
    if (existing) {
      await payload.update({ collection: 'programs', id: existing.id, locale: 'bg', data })
    } else {
      await payload.create({ collection: 'programs', locale: 'bg', data })
    }
    payload.logger.info(`Seeded the program «${program.title}».`)
  }

  // «Предстоящи курсове по …» became «Курсове по …» (the user, 02.11.2026): the sections list every
  // course with its state. Only headings that still start with the old words change.
  const old = 'Предстоящи курсове '
  const { docs: dated } = await payload.find({
    collection: 'programs',
    locale: 'bg',
    depth: 0,
    pagination: false,
    where: { 'upcoming.heading': { like: old } },
  })
  for (const doc of dated) {
    const heading = doc.upcoming?.heading
    if (!heading?.startsWith(old)) continue
    await payload.update({
      collection: 'programs',
      id: doc.id,
      locale: 'bg',
      data: { upcoming: { ...doc.upcoming, heading: `Курсове ${heading.slice(old.length)}` } },
    })
    payload.logger.info(`Renamed «${heading}» on «${doc.title}».`)
  }

  // The ЦПО list, in order, while it's empty (the client's edits always win), with the one
  // profession page Figma has (081105, Trello #27).
  if ((await payload.count({ collection: 'professions' })).totalDocs === 0) {
    for (const profession of professions) {
      await payload.create({
        collection: 'professions',
        locale: 'bg',
        data: { ...withProfessionPage(profession), _status: 'published' },
      })
    }
    payload.logger.info(`Seeded ${professions.length} professions.`)
  } else {
    noteSkipped(payload, 'professions', professions.length)
    await seedProfessionPages(payload)
  }

  // The programmes for pedagogical specialists, in order, while there are none.
  if ((await payload.count({ collection: 'teacher-programmes' })).totalDocs === 0) {
    for (const programme of teacherProgrammes) {
      await payload.create({
        collection: 'teacher-programmes',
        locale: 'bg',
        data: { ...programme, _status: 'published' },
      })
    }
    payload.logger.info(`Seeded ${teacherProgrammes.length} programmes for teachers.`)
  } else noteSkipped(payload, 'teacher-programmes', teacherProgrammes.length)

  // The farmers' funded project and its EU logo strip (uploaded as is), by title.
  const found = await payload.find({
    collection: 'funded-projects',
    where: { title: { equals: farmersProject.title } },
    depth: 0,
    limit: 1,
    draft: true,
  })
  if (found.docs[0]) noteSkipped(payload, 'funded-projects')
  // An existing project gets the profession page's band from Figma while it has none.
  const existing = found.docs[0]
  if (existing && isEmpty(existing.professionPage)) {
    await payload.update({
      collection: 'funded-projects',
      id: existing.id,
      locale: 'bg',
      ...(existing._status === 'published' ? {} : { draft: true }),
      data: { professionPage: farmersProject.professionPage },
    })
    payload.logger.info('Filled the farmers’ project’s band for its profession page.')
  }
  // And the line under its courses' price (Trello #27, v0.43.0), while it has none.
  else if (existing && !existing.professionPage?.priceNote) {
    await payload.update({
      collection: 'funded-projects',
      id: existing.id,
      locale: 'bg',
      ...(existing._status === 'published' ? {} : { draft: true }),
      data: {
        professionPage: {
          ...existing.professionPage,
          priceNote: farmersProject.professionPage.priceNote,
        },
      },
    })
    payload.logger.info('Filled the farmers’ project’s note under its courses’ price.')
  }
  const project =
    found.docs[0] ??
    (await payload.create({
      collection: 'funded-projects',
      locale: 'bg',
      data: {
        ...farmersProject,
        stage: 'current',
        logoStrip: (await uploadOnce(payload, { ...farmersLogoStrip, kind: 'logo' })).id,
        _status: 'published',
      },
    }))

  for (const program of singlePrograms) {
    const { totalDocs } = await payload.count({
      collection: 'programs',
      where: { type: { equals: program.type } },
    })
    if (totalDocs > 0) {
      noteSkipped(payload, 'programs')
      continue
    }
    await payload.create({
      collection: 'programs',
      locale: 'bg',
      data: {
        ...program,
        sections: program.sections.map((section) =>
          section.blockType === 'projects' ? { ...section, projects: [project.id] } : section,
        ),
        _status: 'published',
      } as never,
    })
    payload.logger.info(`Seeded the program «${program.title}».`)
  }
}

type SeededProfession = (typeof professions)[number]
type DegreeRow = { degree: string; entryRequirements?: { text: string }[] | null }

/** A seeded profession with its page's content from Figma, where Figma has one. */
function withProfessionPage(profession: SeededProfession) {
  const page = professionPages.find((candidate) => candidate.code === profession.code)
  if (!page) return profession
  return {
    ...profession,
    highlight: page.highlight,
    longText: page.longText,
    steps: page.steps.map((text) => ({ text })),
    benefits: page.benefits.map((benefit) => ({ ...benefit })),
    degrees: withEntryRequirements(profession.degrees, page.entryRequirements),
  }
}

function withEntryRequirements<T extends DegreeRow>(
  rows: T[],
  requirements: Partial<Record<string, readonly string[]>>,
): T[] {
  return rows.map((row) => {
    const texts = requirements[row.degree]
    return texts && !row.entryRequirements?.length
      ? { ...row, entryRequirements: texts.map((text) => ({ text })) }
      : row
  })
}

/**
 * An existing database's profession that Figma has a page for (081105) gets that page while it
 * has none: only when its long text, steps and benefits are all empty, so the client's own page
 * is never touched. A degree's «Кой може да участва» is filled the same way, while empty.
 */
async function seedProfessionPages(payload: Payload) {
  for (const page of professionPages) {
    const { docs } = await payload.find({
      collection: 'professions',
      where: { code: { equals: page.code } },
      locale: 'bg',
      depth: 0,
      limit: 1,
      draft: true,
    })
    const profession = docs[0]
    if (!profession) continue
    const pageEmpty =
      isEmpty(profession.longText) && !profession.steps?.length && !profession.benefits?.length
    const degrees = withEntryRequirements(profession.degrees ?? [], page.entryRequirements)
    const degreesChanged = degrees.some((row, i) => row !== profession.degrees?.[i])
    const highlightMissing = !profession.highlight
    const brochure = !profession.brochure && page.brochure ? await brochureFile(payload, page.brochure) : null
    if (!pageEmpty && !degreesChanged && !highlightMissing && !brochure) {
      noteSkipped(payload, 'professions:page')
      continue
    }
    await payload.update({
      collection: 'professions',
      id: profession.id,
      locale: 'bg',
      // A draft stays a draft: only a published profession is published again.
      ...(profession._status === 'published' ? {} : { draft: true }),
      data: {
        ...(pageEmpty
          ? {
              longText: page.longText,
              steps: page.steps.map((text) => ({ text })),
              benefits: page.benefits.map((benefit) => ({ ...benefit })),
            }
          : {}),
        ...(degreesChanged ? { degrees } : {}),
        ...(highlightMissing ? { highlight: page.highlight } : {}),
        ...(brochure ? { brochure: brochure.id } : {}),
      } as never,
    })
    payload.logger.info(`Filled the page of profession ${page.code}.`)
  }
}

/** A profession's brochure in «Файлове», found by its title so it's uploaded once. */
async function brochureFile(payload: Payload, { file, title }: { file: string; title: string }) {
  const existing = await payload.find({
    collection: 'files',
    where: { title: { equals: title } },
    depth: 0,
    limit: 1,
  })
  if (existing.docs[0]) return existing.docs[0]
  const data = await readFile(path.resolve(/* turbopackIgnore: true */ process.cwd(), file))
  return payload.create({
    collection: 'files',
    data: { title },
    file: { data, mimetype: 'application/pdf', name: path.basename(file), size: data.length },
  })
}

/**
 * The About page: its copy, photos, the client's documents and both funded projects, while the
 * page is empty. Documents and projects are found by title first, so nothing is duplicated.
 */
async function seedAbout(payload: Payload) {
  const current = await payload.findGlobal({ slug: 'about', locale: 'bg', depth: 0 })
  if (!isEmpty(current.hero?.title)) return noteSkipped(payload, 'global:about')

  const documentIds: number[] = []
  for (const { scan, ...document } of aboutDocuments) {
    const found = await payload.find({
      collection: 'documents',
      where: { title: { equals: document.title } },
      depth: 0,
      limit: 1,
      draft: true,
    })
    if (found.docs[0]) noteSkipped(payload, 'documents')
    const doc =
      found.docs[0] ??
      (await payload.create({
        collection: 'documents',
        locale: 'bg',
        data: { ...document, scan: (await uploadOnce(payload, scan)).id, _status: 'published' },
      }))
    documentIds.push(doc.id)
  }

  // The ПКИП project, after the farmers' (seeded with its programme): the About page lists every
  // published project in the list's order (Trello #36).
  const pkip = await payload.find({
    collection: 'funded-projects',
    where: { title: { equals: pkipProject.title } },
    depth: 0,
    limit: 1,
    draft: true,
  })
  if (pkip.docs[0]) noteSkipped(payload, 'funded-projects')
  else
    await payload.create({
      collection: 'funded-projects',
      locale: 'bg',
      data: {
        ...pkipProject,
        stage: 'current',
        logoStrip: (await uploadOnce(payload, { ...fundingLogo, kind: 'logo' })).id,
        _status: 'published',
      },
    })

  const photos = []
  for (const [i, file] of [
    aboutPhotos.barcelona,
    aboutPhotos.internships,
    aboutPhotos.graz,
  ].entries()) {
    photos.push({
      photo: (await uploadOnce(payload, file)).id,
      caption: about.statement.captions[i],
    })
  }

  await payload.updateGlobal({
    slug: 'about',
    locale: 'bg',
    data: {
      ...about,
      hero: { ...about.hero, photo: (await uploadOnce(payload, aboutPhotos.hero)).id },
      statement: {
        before: about.statement.before,
        highlight: about.statement.highlight,
        after: about.statement.after,
        audiences: about.statement.audiences,
        note: about.statement.note,
        photos,
      },
      licences: { ...about.licences, documents: documentIds.slice(0, 4) },
      documents: { ...about.documents, samples: documentIds.slice(4) },
      projects: about.projects,
    } as never,
  })
  payload.logger.info('Seeded the About page.')
}

/**
 * The Projects page's hero (Trello #37) on an About page seeded before it existed: Figma's copy,
 * while the client hasn't written their own.
 */
async function seedProjectsPage(payload: Payload) {
  const current = await payload.findGlobal({ slug: 'about', locale: 'bg', depth: 0 })
  if (isEmpty(current.hero?.title) || !isEmpty(current.projects?.page))
    return noteSkipped(payload, 'global:about.projects.page')
  await payload.updateGlobal({
    slug: 'about',
    locale: 'bg',
    data: { projects: { ...current.projects, page: about.projects.page } },
  })
  payload.logger.info('Seeded the Projects page’s hero.')
}

/**
 * About's History and Standards as Trello #40 redesigned them, on a page seeded before: the
 * headings' kicker and highlight, Figma's copy for each empty «Стандарти» tile, and the НАПОО
 * licence's scan (a CMS upload, from Documents) as the 2003 licence's picture while no event has
 * one. Only empty fields are filled.
 */
async function seedAboutFeatures(payload: Payload) {
  const current = await payload.findGlobal({ slug: 'about', locale: 'bg', depth: 0 })
  if (isEmpty(current.hero?.title)) return noteSkipped(payload, 'global:about.features')
  const history = { ...current.history }
  const standards = { ...current.standards } as Record<string, unknown>
  let changed = false

  for (const key of ['kicker', 'highlight'] as const) {
    if (isEmpty(history[key]) && about.history[key]) {
      history[key] = about.history[key]
      changed = true
    }
  }
  if (isEmpty(standards.highlight)) {
    standards.highlight = about.standards.highlight
    changed = true
  }
  for (const name of standardsTileNames) {
    if (isEmpty(standards[name])) {
      standards[name] = about.standards[name]
      changed = true
    }
  }

  const items = history.items ?? []
  const licenceEvent = items.findIndex(
    (item) => item.year === '2003' && item.title === 'Лиценз от НАПОО',
  )
  if (licenceEvent >= 0 && items.every((item) => !item.image)) {
    const { docs } = await payload.find({
      collection: 'documents',
      where: { title: { equals: 'Лиценз за ЦПО от НАПОО' } },
      depth: 0,
      limit: 1,
      draft: true,
    })
    const scan = docs[0]?.scan
    if (scan) {
      history.items = items.map((item, i) => (i === licenceEvent ? { ...item, image: scan } : item))
      changed = true
    }
  }

  if (!changed) return noteSkipped(payload, 'global:about.features')
  await payload.updateGlobal({
    slug: 'about',
    locale: 'bg',
    data: { history, standards } as never,
  })
  payload.logger.info('Seeded About’s History and Standards (Trello #40).')
}

/** The contact page's copy and location cards, with their map snapshots. */
async function seedContact(payload: Payload) {
  const current = await payload.findGlobal({ slug: 'contact', locale: 'bg', depth: 0 })
  const data: Record<string, unknown> = {}
  if (isEmpty(current.hero?.title)) data.hero = contact.hero
  if (isEmpty(current.locations)) {
    const locations = []
    for (const { map, ...location } of contact.locations) {
      const media = await uploadOnce(payload, { ...map, mimetype: 'image/webp', kind: 'art' })
      locations.push({ ...location, map: media.id })
    }
    data.locations = locations
  }
  // Figma's 800 × 460 snapshots (seeded before 02.11.2026) give way to the sharp maps; a map the
  // client chose stays.
  else {
    const maps = await Promise.all(
      (current.locations ?? []).map(async (location, i) => {
        const id = typeof location.map === 'object' ? location.map?.id : location.map
        if (!id) return location
        const media = await payload.findByID({ collection: 'media', id, depth: 0 })
        const seeded = contact.locations[i]?.map
        if (!seeded || !/^(plovdiv|sofia)-map\.png$/.test(media.filename ?? '')) return location
        const sharp = await uploadOnce(payload, { ...seeded, mimetype: 'image/webp', kind: 'art' })
        return { ...location, map: sharp.id }
      }),
    )
    if (maps.some((location, i) => location !== current.locations?.[i])) data.locations = maps
  }
  if (Object.keys(data).length === 0) return noteSkipped(payload, 'global:contact')
  await payload.updateGlobal({ slug: 'contact', locale: 'bg', data })
  payload.logger.info(`Seeded the contact page: ${Object.keys(data).join(', ')}.`)
}

type SeedFile = {
  file: string
  mimetype: string
  alt: string
  kind: Media['kind']
  altReviewed?: boolean
}

/** The media document for a seed file: the one uploaded before, or a new upload. */
async function uploadOnce(payload: Payload, { file, mimetype, ...fields }: SeedFile) {
  const name = path.basename(file)
  const existing = await payload.find({
    collection: 'media',
    where: { filename: { equals: name } },
    depth: 0,
    limit: 1,
  })
  if (existing.docs[0]) {
    noteSkipped(payload, 'media')
    return existing.docs[0]
  }

  // The build copies these files next to the standalone server (scripts/prepare-standalone.mjs),
  // so the production seed finds them too.
  const data = await readFile(path.resolve(/* turbopackIgnore: true */ process.cwd(), file))
  return payload.create({
    collection: 'media',
    locale: 'bg',
    data: fields,
    file: { data, mimetype, name, size: data.length },
  })
}

/** The privacy and cookie policies, each when its page has no document yet. */
async function seedLegal(payload: Payload) {
  for (const { sections, ...page } of legalPages) {
    const { totalDocs } = await payload.count({
      collection: 'legal-pages',
      where: { page: { equals: page.page } },
    })
    if (totalDocs > 0) {
      noteSkipped(payload, 'legal-pages')
      continue
    }
    await payload.create({
      collection: 'legal-pages',
      locale: 'bg',
      data: {
        ...page,
        sections: sections.map(({ body, ...section }) => ({ ...section, body: legalBody(body) })),
        _status: 'published',
      },
    })
    payload.logger.info(`Seeded the legal page «${page.title}».`)
  }
}

/** The default sharing image (PR 22): the homepage's classroom photo, when none is chosen. */
async function seedShareImage(payload: Payload) {
  const site = await payload.findGlobal({ slug: 'site', depth: 0 })
  // The hero's old photo was the default here too: it follows the new one.
  if (site.seoImage && !(await isReplacedHomePhoto(payload, site.seoImage)))
    return noteSkipped(payload, 'global:site')
  const home = await payload.findGlobal({ slug: 'home', depth: 0 })
  const photo = home.hero?.photo
  if (!photo) return
  await payload.updateGlobal({
    slug: 'site',
    data: { seoImage: typeof photo === 'object' ? photo.id : photo },
  })
  payload.logger.info('Seeded the default sharing image.')
}
