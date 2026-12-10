// «Уведоми ме» (Trello #55): a visitor leaves an e-mail to hear when a course's or a programme's
// next group is announced. This file is the one schema for what the public form may send, used by
// the server action; the browser's own check is only for the visitor's convenience. Nothing here
// reads the database or the network.

/** The form's fields. Anything else in the body is refused. */
export const notifyFields = ['email', 'consent', 'target', 'website', 'startedAt'] as const

/** The wording the visitor agreed to: raise it when the consent text changes (docs/i18n.md). */
export const consentVersion = '2026-12-10'

export const notifyStatuses = ['waiting', 'notified'] as const
export type NotifyStatus = (typeof notifyStatuses)[number]

export const notifyStatusLabels: Record<NotifyStatus, string> = {
  waiting: 'Чака',
  notified: 'Уведомен',
}

export type NotifyTarget = { kind: 'course'; slug: string } | { kind: 'program'; id: number }

export type NotifyInput = {
  email: string
  target: NotifyTarget
  website: string
  startedAt: number
}

export type NotifyFieldErrors = { email?: 'email'; consent?: 'consent' }

export type NotifyParsed =
  | { ok: true; input: NotifyInput }
  /** The visitor can fix these: the form shows them at its fields. */
  | { ok: false; reason: 'fields'; errors: NotifyFieldErrors; email: string }
  /** Not something the form sends: answered with the generic error, nothing stored. */
  | { ok: false; reason: 'malformed' }

export const maxEmailLength = 254
const maxLocalLength = 64

// One address in the plain form people type: a local part of letters, digits and the usual
// punctuation, an @, and a domain of labels with at least one dot. No spaces, quotes, brackets,
// commas or control characters, so no second address, no display name and no header can ride in.
const emailPattern =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/

/** The address as stored (trimmed, lower case), or null when it isn't one plain address. */
export function normalEmail(value: string): string | null {
  const email = value.trim().toLowerCase()
  if (email.length === 0 || email.length > maxEmailLength) return null
  if (!emailPattern.test(email)) return null
  const [local, domain] = email.split('@')
  if (local.length > maxLocalLength || local.startsWith('.') || local.endsWith('.')) return null
  if (local.includes('..') || !/[a-z]/.test(domain.split('.').at(-1) ?? '')) return null
  return email
}

/** «course:angliyski-a2» or «program:12»: what the page put in the hidden field. */
export function parseTarget(value: string): NotifyTarget | null {
  const course = /^course:([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(value)
  if (course && course[1].length <= 200) return { kind: 'course', slug: course[1] }
  const program = /^program:([1-9][0-9]{0,8})$/.exec(value)
  if (program) return { kind: 'program', id: Number(program[1]) }
  return null
}

export const targetValue = (target: NotifyTarget) =>
  target.kind === 'course' ? `course:${target.slug}` : `program:${target.id}`

/**
 * The form's body, checked against the allow-list. Every value must be one plain string: a file,
 * a field sent twice, or a name that isn't the form's (`email[$ne]`, `where[…]`, `redirect`) makes
 * the whole body malformed. The framework's own hidden fields (`$ACTION_…`) pass.
 */
export function parseNotifyForm(form: FormData): NotifyParsed {
  const values: Partial<Record<(typeof notifyFields)[number], string>> = {}
  const seen = new Set<string>()
  for (const [name, value] of form.entries()) {
    if (name.startsWith('$ACTION')) continue
    if (!(notifyFields as readonly string[]).includes(name))
      return { ok: false, reason: 'malformed' }
    if (typeof value !== 'string' || seen.has(name)) return { ok: false, reason: 'malformed' }
    if (value.length > 1000) return { ok: false, reason: 'malformed' }
    seen.add(name)
    values[name as (typeof notifyFields)[number]] = value
  }

  const target = parseTarget(values.target ?? '')
  if (!target) return { ok: false, reason: 'malformed' }
  const consent = values.consent
  if (consent !== undefined && consent !== 'on') return { ok: false, reason: 'malformed' }

  const typed = (values.email ?? '').trim()
  const email = normalEmail(typed)
  const errors: NotifyFieldErrors = {}
  if (!email) errors.email = 'email'
  if (consent !== 'on') errors.consent = 'consent'
  if (!email || consent !== 'on') {
    // What the visitor typed goes back into the field, as text, cut to a field's length.
    return { ok: false, reason: 'fields', errors, email: echo(typed) }
  }
  return {
    ok: true,
    input: {
      email,
      target,
      website: values.website ?? '',
      startedAt: Number(values.startedAt),
    },
  }
}

/** Typed text for showing back: no control characters, at most an address's length. */
export function echo(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').slice(0, maxEmailLength)
}

/** A cell for a spreadsheet: a value that would start a formula is made plain text. */
export function csvCell(value: string): string {
  const plain = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${plain.replace(/"/g, '""')}"`
}
