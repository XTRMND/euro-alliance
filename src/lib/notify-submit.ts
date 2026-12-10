import type { Payload } from 'payload'
import { looksLikeSpam } from './inquiries'
import { consentVersion, type NotifyInput } from './notify'

// Stores a «Уведоми ме» request (Trello #55). The server action calls it after the form passed
// its schema (src/lib/notify.ts); integration tests call it directly. Only Payload's local API
// with values as data: no SQL is built here and no `where` comes from the visitor.
//
// The answer never says whether the address was already on the list: a new request, a repeated
// one and a bot's all get `sent`, and each does the same reads before it. `error` is for a target
// that isn't a published course or programme, or a failure to store.

export type NotifyOutcome = 'sent' | 'error'

export async function submitNotify(
  payload: Payload,
  input: NotifyInput,
  now = Date.now(),
): Promise<NotifyOutcome> {
  // A bot gets the same answer as a person, and nothing is stored.
  if (looksLikeSpam(input.website, input.startedAt, now)) return 'sent'

  // The target comes from the page as a slug or an id and is resolved here, against what the
  // public may read: a draft, a hidden or an unknown one is no target.
  const { target } = input
  const found =
    target.kind === 'course'
      ? await payload.find({
          collection: 'courses',
          where: { slug: { equals: target.slug } },
          depth: 0,
          limit: 1,
          overrideAccess: false,
        })
      : await payload.find({
          collection: 'programs',
          where: { id: { equals: target.id } },
          depth: 0,
          limit: 1,
          overrideAccess: false,
        })
  const record = found.docs[0]
  if (!record) return 'error'

  const targetKey = `${target.kind}:${record.id}`
  const existing = () =>
    payload.count({
      collection: 'notify-requests',
      where: { and: [{ email: { equals: input.email } }, { targetKey: { equals: targetKey } }] },
      overrideAccess: true,
    })
  if ((await existing()).totalDocs > 0) return 'sent'

  try {
    await payload.create({
      collection: 'notify-requests',
      data: {
        email: input.email,
        [target.kind]: record.id,
        targetKey,
        consentAt: new Date(now).toISOString(),
        consentVersion,
        status: 'waiting',
      },
      overrideAccess: true,
    })
    return 'sent'
  } catch {
    // Two requests at once: the unique index refused the second, and the row is there.
    try {
      return (await existing()).totalDocs > 0 ? 'sent' : 'error'
    } catch {
      return 'error'
    }
  }
}
