import type { Endpoint, PayloadRequest } from 'payload'
import { type Availability, isAvailability } from './availability'

type Switchable = 'courses' | 'professions'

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

/** `POST /api/<collection>/:id/availability` with `{ "availability": "paused" }`: staff only. */
export function availabilityEndpoint(collection: Switchable): Endpoint {
  return {
    path: '/:id/availability',
    method: 'post',
    handler: async (req) => {
      if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
      const id = req.routeParams?.id
      const body = (await req.json?.().catch(() => null)) as { availability?: unknown } | null
      if (typeof id !== 'string' && typeof id !== 'number')
        return Response.json({ error: 'Missing id' }, { status: 400 })
      if (!isAvailability(body?.availability))
        return Response.json({ error: 'Invalid availability' }, { status: 400 })
      try {
        await setAvailability(req, collection, id, body.availability)
      } catch (error) {
        req.payload.logger.error({ err: error }, `availability of ${collection} ${id}`)
        return Response.json({ error: 'Not saved' }, { status: 500 })
      }
      return Response.json({ availability: body.availability })
    },
  }
}
