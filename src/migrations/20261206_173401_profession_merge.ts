import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

// Trello #27 (v0.42.0): the old ЦПО «courses» merge into their professions. The import
// made one course per licensed profession (category «vocational», the code in its tag line, «Код
// 041101 · II и III степен», no profession, no groups): what the profession and its page are now.
// Each one whose code is a profession's is deleted; its address, /courses/<slug>, goes to the
// profession's page (the course route redirects a slug that is a profession's). A vocational course
// with a profession, or without a matching code, stays. So does one someone has worked on since the
// import (edited in the admin, or given a group or a price): it's named in the log, to be moved to
// its profession by hand.
//
// Through Payload, so the courses' versions go with them. Down brings nothing back: the
// placeholders' text was generic and is in git (seed/courses.json at v0.41.0).

const codeOf = (tag: unknown) => (typeof tag === 'string' ? tag.match(/\b(\d{6})\b/)?.[1] : null)

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const professions = await payload.find({
    collection: 'professions',
    depth: 0,
    pagination: false,
    select: { code: true },
    req,
  })
  const codes = new Set(professions.docs.map((profession) => profession.code))

  const courses = await payload.find({
    collection: 'courses',
    where: { category: { equals: 'vocational' } },
    locale: 'bg',
    depth: 0,
    pagination: false,
    draft: true,
    select: { title: true, slug: true, cardTag: true, profession: true, adminEditedAt: true },
    req,
  })
  const candidates = courses.docs.filter((course) => {
    const code = codeOf(course.cardTag)
    return !course.profession && code !== null && code !== undefined && codes.has(code)
  })
  if (candidates.length === 0) {
    payload.logger.info('Merged 0 ЦПО courses into their professions.')
    return
  }

  const ids = candidates.map((course) => course.id)
  const inUse = new Set<number | string>()
  for (const collection of ['groups', 'prices'] as const) {
    const rows = await payload.find({
      collection,
      where: { course: { in: ids } },
      depth: 0,
      pagination: false,
      select: { course: true },
      req,
    })
    for (const row of rows.docs) {
      const course = row.course
      if (course !== null && course !== undefined)
        inUse.add(typeof course === 'object' ? course.id : course)
    }
  }

  const kept = candidates.filter((course) => course.adminEditedAt || inUse.has(course.id))
  const merged = candidates.filter((course) => !kept.includes(course))
  for (const course of merged) {
    await payload.delete({ collection: 'courses', id: course.id, req })
  }
  payload.logger.info(
    `Merged ${merged.length} ЦПО course${merged.length === 1 ? '' : 's'} into their professions.`,
  )
  for (const course of kept) {
    payload.logger.warn(
      `Kept «${course.title}» (/courses/${course.slug}): edited in the admin or has a group or a price. Move it to its profession by hand.`,
    )
  }
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  payload.logger.info('The merged ЦПО courses are not brought back (seed/courses.json at v0.41.0).')
}
