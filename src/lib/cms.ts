import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import { tags } from '@/hooks/revalidate'
import type { CourseFilters } from '@/lib/course-filters'
import type { SiteCourse } from '@/lib/course-state'
import {
  findAllCourses,
  findCourse,
  listCourses,
  relatedCourses,
  withGroups,
} from '@/lib/course-query'
import { startOfTodayInSofia } from '@/lib/format'
import { resolveNavigation } from '@/lib/nav-links'
import { previewed } from '@/lib/preview-request'
import { tintNames } from '@/lib/media/tints'
import { type LevelTest, levelTestOf } from '@/lib/level-test'
import type { LanguagePage } from '@/lib/listings'
import { hasLanguagePage, languages } from '@/lib/routes'
import type { Media, Program } from '@/payload-types'

// Payload reads for the public site. They run as an anonymous visitor (overrideAccess: false), so
// only published content comes back, and are cached in Next's data cache until a Payload hook
// marks them stale (src/hooks/revalidate.ts). The readers of the pages that have a live preview
// (course, programme, article, home, about, contact) first ask whether this render is a preview of
// that page for a signed-in editor (src/lib/preview-request.ts): only then does the page get the
// editor's unsaved document instead.

const payload = () => getPayload({ config })

/**
 * The header, menu and footer links with their addresses (src/lib/nav-links.ts). A link to a
 * programme or a course follows that page: it's read with the page's address fields, as a
 * visitor, so a link to an unpublished page is left out.
 */
export const getNavigation = unstable_cache(
  async () =>
    resolveNavigation(
      await (
        await payload()
      ).findGlobal({
        slug: 'navigation',
        locale: 'bg',
        depth: 1,
        populate: {
          programs: { type: true, language: true, audience: true },
          courses: { slug: true },
        },
        overrideAccess: false,
      }),
    ),
  ['navigation'],
  { tags: [tags.global('navigation'), tags.collection('programs'), tags.collection('courses')] },
)

export const getSite = unstable_cache(
  async () =>
    (await payload()).findGlobal({ slug: 'site', locale: 'bg', depth: 1, overrideAccess: false }),
  ['site'],
  { tags: [tags.global('site')] },
)

export const getOffices = unstable_cache(
  async () =>
    (
      await (
        await payload()
      ).find({
        collection: 'offices',
        locale: 'bg',
        depth: 0,
        sort: 'id',
        limit: 20,
        overrideAccess: false,
      })
    ).docs,
  ['offices'],
  { tags: [tags.collection('offices')] },
)

/**
 * Fills in the tints of photos reached through a relationship: Payload populates the `tints`
 * join only on media queried directly, so related media get theirs with one more query.
 */
export async function attachTints(values: unknown[]) {
  const media = values.filter((value): value is Media => typeof value === 'object' && !!value)
  if (media.length === 0) return
  const { docs } = await (
    await payload()
  ).find({
    collection: 'media-tints',
    where: { source: { in: media.map((m) => m.id) } },
    depth: 0,
    limit: media.length * tintNames.length,
    pagination: false,
    overrideAccess: false,
  })
  for (const m of media) {
    m.tints = { docs: docs.filter((tint) => tint.source === m.id) }
  }
}

/** The homepage global with its photos (and their tints) and the partner logos. */
const getHomeCached = unstable_cache(
  async () => {
    const home = await (
      await payload()
    ).findGlobal({ slug: 'home', locale: 'bg', depth: 1, overrideAccess: false })
    await attachTints([home.hero.photo, home.hero.photoSecondary, home.about?.photo])
    return home
  },
  ['home'],
  { tags: [tags.global('home'), tags.collection('media')] },
)

/**
 * The languages of the translation agency, in the client's order: the list of the published
 * «Преводи и легализация» programme (docs/admin-redesign.md, decision 7).
 */
export const getTranslationLanguages = unstable_cache(
  async () => {
    const { docs } = await (
      await payload()
    ).find({
      collection: 'programs',
      locale: 'bg',
      depth: 0,
      where: { type: { equals: 'translations' } },
      select: { translationLanguages: true },
      limit: 1,
      overrideAccess: false,
    })
    return (docs[0]?.translationLanguages ?? []).map((language) => language.name)
  },
  ['translation-languages'],
  { tags: [tags.collection('programs')] },
)

/** Every published course; the lists filter and order them in code (src/lib/course-query.ts). */
export const getAllCourses = unstable_cache(
  async () => findAllCourses(await payload()),
  ['all-courses'],
  // A profession's switch applies to its courses (Trello #28).
  { tags: [tags.collection('courses'), tags.collection('professions')] },
)

/** The latest published news with their covers' tints. */
export const getLatestNews = unstable_cache(
  async (limit: number) => {
    const { docs } = await (
      await payload()
    ).find({
      collection: 'news',
      locale: 'bg',
      depth: 1,
      select: { title: true, slug: true, date: true, cover: true },
      sort: '-date',
      limit,
      overrideAccess: false,
    })
    await attachTints(docs.map((news) => news.cover))
    return docs
  },
  ['latest-news'],
  { tags: [tags.collection('news'), tags.collection('media')] },
)

/** The course listing for these filters, on the day in Bulgaria. */
export async function getListedCourses(filters: CourseFilters) {
  return listCourses(await getAllCourses(), filters, startOfTodayInSofia())
}

/**
 * Every slug a collection holds, in any state (security audit, Lows): a page read by slug is
 * cached per slug, so an address that names none is answered without a cache entry of its own,
 * and the cache holds no more entries than the collection has documents.
 */
const getSlugs = unstable_cache(
  async (collection: 'courses' | 'news' | 'professions') => {
    const { docs } = await (
      await payload()
    ).find({
      collection,
      locale: 'bg',
      depth: 0,
      pagination: false,
      select: { slug: true },
      overrideAccess: true,
    })
    return docs.map((doc) => (doc as { slug?: string | null }).slug).filter(Boolean) as string[]
  },
  ['slugs'],
  {
    tags: [tags.collection('courses'), tags.collection('news'), tags.collection('professions')],
  },
)

const knownSlug = async (collection: 'courses' | 'news' | 'professions', slug: string) =>
  (await getSlugs(collection)).includes(slug)

/**
 * A published course by slug, or null. A profession's course is read with its profession and its
 * funding project (Trello #27), so a change to either shows on the course's page.
 */
const getCourseCached = unstable_cache(
  async (slug: string) => findCourse(await payload(), slug),
  ['course'],
  {
    tags: [
      tags.collection('courses'),
      tags.collection('offices'),
      tags.collection('professions'),
      tags.collection('funded-projects'),
    ],
  },
)

/** «Подобни курсове» for a course page. */
export async function getRelatedCourses(
  course: Pick<SiteCourse, 'id' | 'category' | 'language' | 'voucherEligible' | 'examPrep'>,
) {
  return relatedCourses(await getAllCourses(), course, startOfTodayInSofia())
}

/** The contact page global with its location maps. */
const getContactCached = unstable_cache(
  async () =>
    (await payload()).findGlobal({
      slug: 'contact',
      locale: 'bg',
      depth: 1,
      overrideAccess: false,
    }),
  ['contact'],
  { tags: [tags.global('contact'), tags.collection('media')] },
)

/** The published language program for a language and audience, with its related cards. */
const getLanguageProgramCached = unstable_cache(
  async (language: string, audience: string) =>
    (
      await (
        await payload()
      ).find({
        collection: 'programs',
        locale: 'bg',
        depth: 2,
        where: {
          and: [
            { type: { equals: 'language' } },
            { language: { equals: language } },
            { audience: { equals: audience } },
          ],
        },
        limit: 1,
        overrideAccess: false,
      })
    ).docs[0] ?? null,
  ['language-program'],
  {
    tags: [
      tags.collection('programs'),
      tags.collection('certificates'),
      tags.collection('textbook-systems'),
    ],
  },
)

/**
 * The languages with a published language page, in the site's order (About's «Стандарти» flags,
 * Trello #40).
 */
export const getProgramLanguages = unstable_cache(
  async () => {
    const { docs } = await (
      await payload()
    ).find({
      collection: 'programs',
      locale: 'bg',
      depth: 0,
      where: { type: { equals: 'language' } },
      pagination: false,
      select: { language: true },
      overrideAccess: false,
    })
    const taught = new Set(docs.map((doc) => doc.language))
    return languages.filter((language) => taught.has(language))
  },
  ['program-languages'],
  { tags: [tags.collection('programs')] },
)

/** A language page a visitor may open, with its free test when it has one (Trello #81). */
export type LanguagePageInfo = LanguagePage & { levelTest: LevelTest | null }

/**
 * Every language page a visitor may open (published, not hidden), with its free test: the cards,
 * the rows and the ticket of «Езикови курсове» (v0.99.0).
 */
export const getLanguagePages = unstable_cache(
  async (): Promise<LanguagePageInfo[]> => {
    const { docs } = await (
      await payload()
    ).find({
      collection: 'programs',
      locale: 'bg',
      depth: 0,
      where: { type: { equals: 'language' } },
      pagination: false,
      select: { type: true, language: true, audience: true, levelTest: true },
      overrideAccess: false,
    })
    return docs.flatMap((doc) =>
      doc.language && doc.audience && hasLanguagePage(doc.language, doc.audience)
        ? [{ language: doc.language, audience: doc.audience, levelTest: levelTestOf(doc) }]
        : [],
    )
  },
  ['language-pages'],
  { tags: [tags.collection('programs')] },
)

/**
 * The fixed destinations (src/lib/destinations.ts) whose programme page is hidden with «Скрий»
 * (Trello #61): a homepage card to one isn't shown, so it never leads to a missing page. Read as
 * staff: a hidden page isn't a visitor's to read.
 */
export const getHiddenProgramDestinations = unstable_cache(
  async (): Promise<string[]> => {
    const { docs } = await (
      await payload()
    ).find({
      collection: 'programs',
      depth: 0,
      pagination: false,
      overrideAccess: true,
      where: { availability: { equals: 'hidden' } },
      select: { type: true },
    })
    const destinationOf: Record<string, string> = {
      teachers: 'teachers',
      farmers: 'farmers',
      computer: 'computerCourses',
    }
    return docs.flatMap((doc) =>
      doc.type && destinationOf[doc.type] ? [destinationOf[doc.type]] : [],
    )
  },
  ['hidden-program-destinations'],
  { tags: [tags.collection('programs')] },
)

/** The published program of a type that has one page (vouchers, professions, teachers …). */
const getProgramCached = unstable_cache(
  async (type: Exclude<Program['type'], 'language'>) =>
    (
      await (
        await payload()
      ).find({
        collection: 'programs',
        locale: 'bg',
        depth: 2,
        where: { type: { equals: type } },
        limit: 1,
        overrideAccess: false,
      })
    ).docs[0] ?? null,
  ['program'],
  {
    tags: [
      tags.collection('programs'),
      tags.collection('certificates'),
      tags.collection('textbook-systems'),
    ],
  },
)

/** The published ЦПО professions, in the admin's order. */
export const getProfessions = unstable_cache(
  async () =>
    (
      await (
        await payload()
      ).find({
        collection: 'professions',
        locale: 'bg',
        depth: 0,
        sort: '_order',
        limit: 200,
        overrideAccess: false,
      })
    ).docs,
  ['professions'],
  { tags: [tags.collection('professions')] },
)

/**
 * A published profession by its slug, as an anonymous visitor (one switched off with «Скрий
 * напълно» isn't found), with its brochure. «Файлове» records are staff-only (v0.29.1), so the
 * brochure is read on its own with access overridden: only its title, address, type and size.
 */
const getProfessionCached = unstable_cache(
  async (slug: string) => {
    const client = await payload()
    const { docs } = await client.find({
      collection: 'professions',
      locale: 'bg',
      depth: 0,
      joins: false,
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: false,
    })
    const profession = docs[0]
    if (!profession) return null
    const brochureId =
      typeof profession.brochure === 'object' ? profession.brochure?.id : profession.brochure
    const brochure = brochureId
      ? await client
          .findByID({
            collection: 'files',
            id: brochureId,
            depth: 0,
            overrideAccess: true,
            select: { title: true, url: true, filesize: true, mimeType: true, filename: true },
          })
          .catch(() => null)
      : null
    return { profession, brochure }
  },
  ['profession'],
  { tags: [tags.collection('professions'), tags.collection('files')] },
)

/** The sample documents of «Документи и лицензи», each with its scan. */
export const getSamples = unstable_cache(
  async () =>
    (
      await (
        await payload()
      ).find({
        collection: 'documents',
        locale: 'bg',
        depth: 1,
        where: { type: { equals: 'sample' } },
        limit: 20,
        overrideAccess: false,
      })
    ).docs,
  ['samples'],
  { tags: [tags.collection('documents'), tags.collection('media')] },
)

const examsSince = unstable_cache(
  async (since: string) =>
    (
      await (
        await payload()
      ).find({
        collection: 'exams',
        locale: 'bg',
        depth: 0,
        where: { date: { greater_than_equal: since } },
        sort: 'date',
        limit: 100,
        overrideAccess: false,
      })
    ).docs,
  ['exams'],
  { tags: [tags.collection('exams')] },
)

/** Published ЦПО exams from 60 days ago on, by date. The day is part of the cache key. */
export function getExams() {
  const since = new Date(startOfTodayInSofia())
  since.setUTCDate(since.getUTCDate() - 60)
  return examsSince(since.toISOString())
}

/** The published programmes for pedagogical specialists, in the admin's order. */
export const getTeacherProgrammes = unstable_cache(
  async () =>
    (
      await (
        await payload()
      ).find({
        collection: 'teacher-programmes',
        locale: 'bg',
        depth: 0,
        sort: '_order',
        limit: 200,
        overrideAccess: false,
      })
    ).docs,
  ['teacher-programmes'],
  { tags: [tags.collection('teacher-programmes')] },
)

/**
 * Every published news item, newest first, without its body: for the listing, «Актуални новини»
 * and «Още новини». The covers come with their tints.
 */
export const getNewsList = unstable_cache(
  async () => {
    const { docs } = await (
      await payload()
    ).find({
      collection: 'news',
      locale: 'bg',
      depth: 1,
      select: { title: true, slug: true, date: true, cover: true, excerpt: true },
      sort: '-date',
      pagination: false,
      overrideAccess: false,
    })
    await attachTints(docs.map((news) => news.cover))
    return docs
  },
  ['news-list'],
  { tags: [tags.collection('news'), tags.collection('media')] },
)

/** A published news article by slug, with its cover's tint, or null. */
const getNewsArticleCached = unstable_cache(
  async (slug: string) => {
    const { docs } = await (
      await payload()
    ).find({
      collection: 'news',
      locale: 'bg',
      depth: 1,
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: false,
    })
    const article = docs[0] ?? null
    if (article) await attachTints([article.cover])
    return article
  },
  ['news-article'],
  { tags: [tags.collection('news'), tags.collection('media')] },
)

/** The About page with its documents and photos (the photos with their tints). */
const getAboutCached = unstable_cache(
  async () => {
    const about = await (
      await payload()
    ).findGlobal({ slug: 'about', locale: 'bg', depth: 2, overrideAccess: false })
    await attachTints([about.hero?.photo, ...(about.statement?.photos ?? []).map((p) => p.photo)])
    return about
  },
  ['about'],
  {
    tags: [tags.global('about'), tags.collection('documents'), tags.collection('media')],
  },
)

/**
 * Every published funded project, in the admin list's drag order (`orderable`), with its logo
 * strip: the About page's project cards. Nothing to pick in the About global (Trello #36).
 */
/**
 * Every published funded project, current ones first, each group in the list's drag order (the
 * Projects page and About's first two, Trello #37). Read past access control: a project's
 * documents in «Файлове» are staff-only as records (a file opens for anyone with its address), so
 * a visitor's read would get their ids without a title or an address. Only published projects
 * are asked for, and the page shows a document's title, address, type and size, nothing else.
 */
export const getFundedProjects = unstable_cache(
  async () => {
    const { docs } = await (
      await payload()
    ).find({
      collection: 'funded-projects',
      locale: 'bg',
      depth: 1,
      sort: ['stage', '_order'],
      limit: 100,
      draft: false,
      overrideAccess: true,
      where: { _status: { equals: 'published' } },
    })
    return docs
  },
  ['funded-projects'],
  {
    tags: [tags.collection('funded-projects'), tags.collection('media'), tags.collection('files')],
  },
)

/** A published legal page (privacy or cookies), with its PDF, or null. */
export const getLegalPage = unstable_cache(
  async (page: 'privacy' | 'cookies') => {
    const { docs } = await (
      await payload()
    ).find({
      collection: 'legal-pages',
      locale: 'bg',
      depth: 1,
      where: { page: { equals: page } },
      limit: 1,
      overrideAccess: false,
    })
    return docs[0] ?? null
  },
  ['legal-page'],
  { tags: [tags.collection('legal-pages'), tags.collection('media')] },
)

/** Published courses by id, for the search results (in the given order). */
export const getCoursesByIds = unstable_cache(
  async (ids: number[]) => {
    if (ids.length === 0) return []
    const cms = await payload()
    const { docs } = await cms.find({
      collection: 'courses',
      locale: 'bg',
      depth: 1,
      joins: false,
      where: { id: { in: ids } },
      pagination: false,
      overrideAccess: false,
    })
    const courses = await withGroups(cms, docs)
    return ids.flatMap((id) => courses.filter((course) => course.id === id))
  },
  ['courses-by-ids'],
  { tags: [tags.collection('courses')] },
)

/** Published news by id with their covers' tints, for the search results (in the given order). */
export const getNewsByIds = unstable_cache(
  async (ids: number[]) => {
    if (ids.length === 0) return []
    const { docs } = await (
      await payload()
    ).find({
      collection: 'news',
      locale: 'bg',
      depth: 1,
      select: { title: true, slug: true, date: true, cover: true },
      where: { id: { in: ids } },
      pagination: false,
      overrideAccess: false,
    })
    await attachTints(docs.map((news) => news.cover))
    return ids.flatMap((id) => docs.filter((news) => news.id === id))
  },
  ['news-by-ids'],
  { tags: [tags.collection('news'), tags.collection('media')] },
)

// The pages with a live preview: the previewed document, or else the published one.
export const getHome = async () =>
  (await previewed<Awaited<ReturnType<typeof getHomeCached>>>('home')) ?? getHomeCached()
export const getCourse = async (slug: string) =>
  (await previewed<Awaited<ReturnType<typeof getCourseCached>>>('courses')) ??
  ((await knownSlug('courses', slug)) ? getCourseCached(slug) : null)
export const getContact = async () =>
  (await previewed<Awaited<ReturnType<typeof getContactCached>>>('contact')) ?? getContactCached()
export const getNewsArticle = async (slug: string) =>
  (await previewed<Awaited<ReturnType<typeof getNewsArticleCached>>>('news')) ??
  ((await knownSlug('news', slug)) ? getNewsArticleCached(slug) : null)
export const getProfession = async (slug: string) =>
  (await knownSlug('professions', slug)) ? getProfessionCached(slug) : null
export const getAbout = async () =>
  (await previewed<Awaited<ReturnType<typeof getAboutCached>>>('about')) ?? getAboutCached()
export const getLanguageProgram = async (language: string, audience: string) =>
  (await previewed<Program>('programs')) ?? getLanguageProgramCached(language, audience)
export const getProgram = async (type: Exclude<Program['type'], 'language'>) =>
  (await previewed<Program>('programs')) ?? getProgramCached(type)
