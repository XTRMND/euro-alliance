'use server'

import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { clientIp } from '@/lib/client-ip'
import { rateLimiter } from '@/lib/inquiries'
import { type NotifyFieldErrors, parseNotifyForm } from '@/lib/notify'
import { submitNotify } from '@/lib/notify-submit'

// «Уведоми ме»'s server action (Trello #55). A Server Action: it runs on POST only, and Next
// refuses one whose Origin isn't this site's host, so another site can't submit the form for a
// visitor. The form works without JavaScript too: the browser posts it and the page comes back
// with this state in it. Nothing here redirects, fetches, or takes an address to go to from the
// visitor; no e-mail is sent; the address isn't logged.

export type NotifyState =
  | { status: 'idle' }
  | { status: 'invalid'; errors: NotifyFieldErrors; email: string }
  | { status: 'error'; email: string }
  | { status: 'sent'; email: string }

// Five requests per visitor's address and three per e-mail address in ten minutes, per app
// instance (the wizard's limiter). The form's body is a few short fields: anything over 8 KB is
// not the form.
const allowVisitor = rateLimiter(5, 10 * 60 * 1000)
const allowAddress = rateLimiter(3, 10 * 60 * 1000)
const maxBodyBytes = 8 * 1024

export async function requestNotify(_: NotifyState, formData: FormData): Promise<NotifyState> {
  const head = await headers()
  const length = Number(head.get('content-length') ?? 0)
  const parsed =
    length > maxBodyBytes
      ? ({ ok: false, reason: 'malformed' } as const)
      : parseNotifyForm(formData)

  if (!parsed.ok && parsed.reason === 'fields') {
    return { status: 'invalid', errors: parsed.errors, email: parsed.email }
  }
  if (!parsed.ok) return { status: 'error', email: '' }

  const { input } = parsed
  if (!allowVisitor(clientIp(head.get('x-forwarded-for'))) || !allowAddress(input.email)) {
    return { status: 'error', email: input.email }
  }
  try {
    const payload = await getPayload({ config })
    const outcome = await submitNotify(payload, input)
    return { status: outcome, email: input.email }
  } catch {
    return { status: 'error', email: input.email }
  }
}
