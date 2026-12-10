import type { Payload, Where } from 'payload'
import { isHideableProgram, type Switchable } from './availability'

// What is still on the site under a record (Trello #61): a profession, or a programme's page, can
// be switched off only once every course under it is (and, on «Педагогически специалисти», every
// programme of its list). «On the site» means published and running: a course left with its notice
// («Остави страницата с бележка») or hidden altogether is off, and so is a draft. A course and a
// programme for teachers have nothing under them.

export type VisibleUnder = {
  /** Whether this record can be switched off at all (not a language or vouchers page). */
  hideable: boolean
  courses: number
  /** Programmes for teachers, on the teachers' page. */
  programmes: number
}

const onSite: Where[] = [
  { _status: { equals: 'published' } },
  { availability: { equals: 'running' } },
]

const count = async (
  payload: Payload,
  collection: 'courses' | 'teacher-programmes',
  where: Where[],
) =>
  (await payload.count({ collection, where: { and: [...onSite, ...where] }, overrideAccess: true }))
    .totalDocs

export async function visibleUnder(
  payload: Payload,
  collection: Switchable,
  id: number | string,
): Promise<VisibleUnder> {
  if (collection === 'professions') {
    const courses = await count(payload, 'courses', [{ profession: { equals: id } }])
    return { hideable: true, courses, programmes: 0 }
  }
  if (collection === 'programs') {
    const program = await payload.findByID({
      collection,
      id,
      depth: 0,
      overrideAccess: true,
      select: { type: true },
    })
    if (!isHideableProgram(program.type)) return { hideable: false, courses: 0, programmes: 0 }
    const [courses, programmes] = await Promise.all([
      count(payload, 'courses', [{ category: { equals: program.type } }]),
      program.type === 'teachers' ? count(payload, 'teacher-programmes', []) : 0,
    ])
    return { hideable: true, courses, programmes }
  }
  return { hideable: true, courses: 0, programmes: 0 }
}

/** Whether anything under it is still on the site. */
export const hasVisible = (under: VisibleUnder) => under.courses + under.programmes > 0
