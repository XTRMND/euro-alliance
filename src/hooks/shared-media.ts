import { APIError, type CollectionBeforeOperationHook, type Endpoint } from 'payload'
import { mediaUsage, placeName } from '@/lib/media/usage'

// A media record used in more than one place keeps its file (the client, 17.12.2026: a GreenHost
// logo put into the shared record replaced the other project's EU logo strip). Its alt text and
// kind may still change: they describe the same picture. A new file goes into the field it's
// meant for, as a new record.

/** At most five places by name: a news cover can be on a dozen articles. */
const named = (places: string[]) =>
  places.length > 5
    ? `${places.slice(0, 5).join(', ')} и още ${places.length - 5}`
    : places.join(', ')

export const sharedFileMessage = (places: string[]) =>
  `Този файл се използва на ${places.length} места: ${named(places)}. Нов файл тук ще смени ` +
  'картинката навсякъде. За да я смените само на едно място, затворете прозореца, махнете ' +
  'файла от полето там с «×» и качете новия.'

/** Before Payload deletes the old file and writes the new one, which comes ahead of beforeChange. */
export const keepSharedFile: CollectionBeforeOperationHook = async ({ args, operation, req }) => {
  const id = (args as { id?: number | string }).id
  if (operation !== 'update' || !req.file || id === undefined) return args
  const uses = await mediaUsage(req.payload, id)
  if (uses.length > 1)
    throw new APIError(sharedFileMessage(uses.map(placeName)), 400, undefined, true)
  return args
}

/** GET /api/media/:id/usage, for the notice at the top of a file's form (staff only). */
export const mediaUsageEndpoint: Endpoint = {
  path: '/:id/usage',
  method: 'get',
  handler: async (req) => {
    if (!req.user) return Response.json({ message: 'Forbidden' }, { status: 403 })
    const id = req.routeParams?.id
    if (!/^\d+$/.test(String(id ?? '')))
      return Response.json({ message: 'Not found' }, { status: 404 })
    return Response.json({ uses: await mediaUsage(req.payload, Number(id)) })
  },
}
