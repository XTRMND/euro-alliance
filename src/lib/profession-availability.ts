import type { Payload } from 'payload'
import { type Availability, availabilityOf } from './availability'

// A profession switched off with «Скрий» switches off its courses too (Trello #28, with #27's
// link): computed on read, so each course keeps its own switch and comes back as it was when the
// profession is turned on again. The stricter of the two applies: hidden, then paused.

type Off = Exclude<Availability, 'running'>
type WithProfession = { profession?: number | { id: number } | null; availability?: string | null }

const idOf = (value: WithProfession['profession']) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/**
 * The professions that aren't running, by id. Read as staff: a hidden profession isn't a
 * visitor's to read, and its courses must still be found to be switched off.
 */
export async function switchedOffProfessions(payload: Payload): Promise<Map<number, Off>> {
  const { docs } = await payload.find({
    collection: 'professions',
    depth: 0,
    pagination: false,
    overrideAccess: true,
    where: { availability: { not_equals: 'running' } },
    select: { availability: true },
  })
  const off = new Map<number, Off>()
  for (const doc of docs) {
    const availability = availabilityOf(doc)
    if (availability !== 'running') off.set(doc.id, availability)
  }
  return off
}

const rank: Record<Availability, number> = { running: 0, paused: 1, hidden: 2 }

/** A course's availability with its profession's: the stricter of the two. */
export function courseAvailability(course: WithProfession, off: Map<number, Off>): Availability {
  const own = availabilityOf(course)
  const id = idOf(course.profession)
  const profession = (id !== null && off.get(id)) || 'running'
  return rank[profession] > rank[own] ? profession : own
}
