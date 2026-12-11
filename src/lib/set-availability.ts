import type { Endpoint, PayloadRequest } from 'payload'
import {
  type Availability,
  isAvailability,
  type Switchable,
  switchOffOptionsFor,
} from './availability'
import { hasVisible, type VisibleUnder, visibleUnder } from './visible-under'

/** A record as `update` takes it back: without its id, dates and join fields (a course's groups
 * and prices are read with it, never written through it). */
const asData = (doc: object) =>
  Object.fromEntries(
    Object.entries(doc).filter(
      ([key]) => !['id', 'createdAt', 'updatedAt', 'groups', 'prices'].includes(key),
    ),
  )

/**
 * Switches a course or a profession on or off at once (Trello #28), keeping what an editor has
 * in progress. Payload's `update` starts from the latest version, so on a published record with
 * newer changes saved as a draft, a plain update would publish that draft. Instead the published
 * version is written again with the new value, and then the draft on top of it, so the draft
 * stays the latest version and unpublished. A record that was never published (or was
 * unpublished) only gets a draft.
 */
export async function setAvailability(
  req: PayloadRequest,
  collection: Switchable,
  id: number | string,
  availability: Availability,
) {
  const { payload } = req
  const read = { collection, id, depth: 0, req, locale: 'bg' } as const
  const live = await payload.findByID({ ...read, draft: false })
  const latest = await payload.findByID({ ...read, draft: true })
  const write = (data: Record<string, unknown>, draft: boolean) =>
    payload.update({ collection, id, data: data as never, draft, req, locale: 'bg' })

  if (live._status !== 'published') {
    await write({ availability }, true)
    return
  }
  await write({ ...asData(live), availability, _status: 'published' }, false)
  if (latest._status === 'draft')
    await write({ ...asData(latest), availability, _status: 'draft' }, true)
}

export type Refusal =
  { reason: 'Invalid availability' | 'Not hideable' } | { reason: 'visible'; under: VisibleUnder }

/**
 * Why a record can't take this value now, or null when it can (Trello #61). Switching on is never
 * refused. Switching off is, for a way this kind of record doesn't have, for a page that can't be
 * hidden at all, and while something under the record is still on the site.
 */
export async function refusal(
  req: PayloadRequest,
  collection: Switchable,
  id: number | string,
  availability: Availability,
): Promise<Refusal | null> {
  if (availability === 'running') return null
  if (!switchOffOptionsFor(collection).some((option) => option.value === availability))
    return { reason: 'Invalid availability' }
  const under = await visibleUnder(req.payload, collection, id)
  if (!under.hideable) return { reason: 'Not hideable' }
  return hasVisible(under) ? { reason: 'visible', under } : null
}

const idOf = (req: PayloadRequest) => {
  const id = req.routeParams?.id
  return typeof id === 'string' || typeof id === 'number' ? id : null
}

/**
 * `POST /api/<collection>/:id/availability` with `{ "availability": "paused" }`: staff only. A
 * profession or a programme's page is switched off only once nothing under it is on the site
 * (Trello #61): otherwise 409 with what is still shown. Switching back on is never refused, and
 * it doesn't switch anything under it back on.
 */
export function availabilityEndpoint(collection: Switchable): Endpoint {
  return {
    path: '/:id/availability',
    method: 'post',
    handler: async (req) => {
      if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
      const id = idOf(req)
      const body = (await req.json?.().catch(() => null)) as { availability?: unknown } | null
      if (id === null) return Response.json({ error: 'Missing id' }, { status: 400 })
      const availability = body?.availability
      if (!isAvailability(availability))
        return Response.json({ error: 'Invalid availability' }, { status: 400 })
      try {
        const refused = await refusal(req, collection, id, availability)
        if (refused?.reason === 'visible')
          return Response.json({ error: 'Visible', ...refused.under }, { status: 409 })
        if (refused) return Response.json({ error: refused.reason }, { status: 400 })
        await setAvailability(req, collection, id, availability)
      } catch (error) {
        req.payload.logger.error({ err: error }, `availability of ${collection} ${id}`)
        return Response.json({ error: 'Not saved' }, { status: 500 })
      }
      return Response.json({ availability })
    },
  }
}

/** `GET /api/<collection>/:id/availability`: what is still on the site under it. Staff only. */
export function visibleUnderEndpoint(collection: Switchable): Endpoint {
  return {
    path: '/:id/availability',
    method: 'get',
    handler: async (req) => {
      if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
      const id = idOf(req)
      if (id === null) return Response.json({ error: 'Missing id' }, { status: 400 })
      try {
        return Response.json(await visibleUnder(req.payload, collection, id))
      } catch {
        return Response.json({ error: 'Not found' }, { status: 404 })
      }
    },
  }
}

/** Both endpoints of a collection with «Провежда се». */
export const availabilityEndpoints = (collection: Switchable): Endpoint[] => [
  availabilityEndpoint(collection),
  visibleUnderEndpoint(collection),
]
